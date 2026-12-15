// @vitest-environment node
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  queryMock,
  writeAuditMock,
  signAccessTokenMock,
  signMfaChallengeMock,
  verifyMfaChallengeMock,
  verifyPasswordMock,
  decryptMfaSecretMock,
  verifyTotpStepMock,
  sha256Mock,
} = vi.hoisted(() => ({
  queryMock: vi.fn(),
  writeAuditMock: vi.fn(),
  signAccessTokenMock: vi.fn(() => "admin-access-token"),
  signMfaChallengeMock: vi.fn(() => "short-lived-challenge"),
  verifyMfaChallengeMock: vi.fn(() => ({ userId: "admin-1", sessionVersion: 3 })),
  verifyPasswordMock: vi.fn(async () => true),
  decryptMfaSecretMock: vi.fn(() => "decrypted-totp-secret"),
  verifyTotpStepMock: vi.fn(() => 12345),
  sha256Mock: vi.fn((value: string) => `hash-${value}`),
}));

vi.mock("../db.ts", () => ({
  query: queryMock,
  pool: {},
  withTransaction: vi.fn(),
  closePool: vi.fn(),
}));

vi.mock("../audit.ts", () => ({ writeAudit: writeAuditMock }));

vi.mock("../lib/mailer.ts", () => ({
  appUrl: () => "http://localhost:8080",
  queueEmail: vi.fn(),
}));

vi.mock("../auth.ts", () => ({
  hashPassword: vi.fn(),
  signAccessToken: signAccessTokenMock,
  signMfaChallenge: signMfaChallengeMock,
  verifyMfaChallenge: verifyMfaChallengeMock,
  verifyPassword: verifyPasswordMock,
}));

vi.mock("../lib/compliance.ts", () => ({
  decryptMfaSecret: decryptMfaSecretMock,
  verifyTotpStep: verifyTotpStepMock,
  randomToken: vi.fn(),
  sha256: sha256Mock,
}));

const admin = {
  id: "admin-1",
  clinic_id: "clinic-1",
  role: "admin",
  name: "Clinic Admin",
  password_hash: "argon-hash",
  credential_status: "active",
  can_manage_admins: true,
  session_version: 3,
  failed_login_attempts: 0,
  locked_until: null,
  mfa_enabled: true,
  mfa_secret: "v1:encrypted",
  mfa_last_used_step: null,
  mfa_backup_codes: ["hash-ABCDEF123456"] as unknown as string[],
};

async function loadApp() {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = "postgres://test:test@localhost:5432/test";
  process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";
  process.env.CORS_ORIGIN = "http://localhost:8080";
  const { createApp } = await import("../index.ts");
  return createApp();
}

beforeEach(() => {
  queryMock.mockReset();
  writeAuditMock.mockReset();
  signAccessTokenMock.mockClear();
  signMfaChallengeMock.mockClear();
  verifyMfaChallengeMock.mockClear();
  verifyPasswordMock.mockReset();
  verifyPasswordMock.mockResolvedValue(true);
  decryptMfaSecretMock.mockClear();
  verifyTotpStepMock.mockReset();
  verifyTotpStepMock.mockReturnValue(12345);
  sha256Mock.mockImplementation((value: string) => `hash-${value}`);
  admin.mfa_backup_codes = ["hash-ABCDEF123456"];
  queryMock.mockImplementation(async (sql: string) => {
    if (sql.includes("FROM users") && (sql.includes("WHERE lower(email)") || sql.includes("WHERE id = $1 LIMIT 1"))) {
      return { rows: [admin] };
    }
    if (sql.includes("UPDATE users") && sql.includes("mfa_last_used_step")) {
      return { rows: [{ id: admin.id }] };
    }
    if (sql.includes("UPDATE users") && sql.includes("mfa_backup_codes - $1")) {
      admin.mfa_backup_codes = (admin.mfa_backup_codes || []).filter((code) => code !== "hash-ABCDEF123456");
      return { rows: [{ id: admin.id }] };
    }
    return { rows: [] };
  });
});

describe("admin MFA login enforcement", () => {
  it("does not issue an access cookie until the authenticator code is verified", async () => {
    const app = await loadApp();
    const login = await request(app)
      .post("/api/auth/login")
      .send({ identifier: "admin@example.com", password: "correct-password" })
      .expect(200);

    expect(login.body).toEqual({ mfaRequired: true });
    const loginCookies = login.headers["set-cookie"] as unknown as string[];
    expect(loginCookies.some((cookie) => cookie.startsWith("mfa_challenge="))).toBe(true);
    expect(loginCookies.some((cookie) => cookie.startsWith("access_token=admin-access-token"))).toBe(false);

    const verified = await request(app)
      .post("/api/auth/mfa/verify")
      .set("Cookie", "mfa_challenge=short-lived-challenge")
      .set("Origin", "http://localhost:8080")
      .send({ code: "123456" })
      .expect(200);

    expect(verified.body.user).toMatchObject({ id: "admin-1", role: "admin" });
    const verificationCookies = verified.headers["set-cookie"] as unknown as string[];
    expect(verificationCookies.some((cookie) => cookie.startsWith("access_token=admin-access-token"))).toBe(true);
    expect(verifyMfaChallengeMock).toHaveBeenCalledWith("short-lived-challenge");
    expect(decryptMfaSecretMock).toHaveBeenCalledWith("v1:encrypted");
    expect(queryMock.mock.calls.some(([sql]) => String(sql).includes("mfa_last_used_step"))).toBe(true);
    expect(writeAuditMock).toHaveBeenCalled();
  });

  it("rejects a TOTP time step that has already been used", async () => {
    queryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM users") && (sql.includes("WHERE lower(email)") || sql.includes("WHERE id = $1 LIMIT 1"))) {
        return { rows: [{ ...admin, mfa_last_used_step: 12345 }] };
      }
      if (sql.includes("UPDATE users") && sql.includes("mfa_last_used_step")) {
        return { rows: [] };
      }
      return { rows: [] };
    });
    const app = await loadApp();
    await request(app)
      .post("/api/auth/login")
      .send({ identifier: "admin@example.com", password: "correct-password" })
      .expect(200);

    const response = await request(app)
      .post("/api/auth/mfa/verify")
      .set("Cookie", "mfa_challenge=short-lived-challenge")
      .set("Origin", "http://localhost:8080")
      .send({ code: "123456" })
      .expect(401);

    expect(response.body.error).toContain("already been used");
    expect(signAccessTokenMock).not.toHaveBeenCalled();
  });

  it("accepts a hashed backup code and removes it after one use", async () => {
    const app = await loadApp();
    await request(app)
      .post("/api/auth/login")
      .send({ identifier: "admin@example.com", password: "correct-password" })
      .expect(200);

    const verified = await request(app)
      .post("/api/auth/mfa/verify")
      .set("Cookie", "mfa_challenge=short-lived-challenge")
      .set("Origin", "http://localhost:8080")
      .send({ code: "abcdef123456" })
      .expect(200);

    expect(verified.body.user.id).toBe("admin-1");
    expect(admin.mfa_backup_codes).toEqual([]);
    expect(queryMock.mock.calls.some(([sql]) => String(sql).includes("mfa_backup_codes - $1"))).toBe(true);
  });

  it("rejects invalid TOTP codes and does not create an authenticated cookie", async () => {
    verifyTotpStepMock.mockReturnValue(null);
    const app = await loadApp();

    await request(app)
      .post("/api/auth/login")
      .send({ identifier: "admin@example.com", password: "correct-password" })
      .expect(200);

    const response = await request(app)
      .post("/api/auth/mfa/verify")
      .set("Cookie", "mfa_challenge=short-lived-challenge")
      .set("Origin", "http://localhost:8080")
      .send({ code: "000000" })
      .expect(401);

    const cookies = response.headers["set-cookie"] as unknown as string[] | undefined;
    expect(cookies?.some((cookie) => cookie.startsWith("access_token="))).not.toBe(true);
    expect(queryMock.mock.calls.some(([sql]) => String(sql).includes("failed_login_attempts = failed_login_attempts + 1"))).toBe(true);
  });
});
