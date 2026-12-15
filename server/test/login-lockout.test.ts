// @vitest-environment node
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryMock, verifyPasswordMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
  verifyPasswordMock: vi.fn(),
}));

vi.mock("../db.ts", () => ({
  query: queryMock,
  pool: {},
  closePool: vi.fn(),
}));

vi.mock("../auth.ts", () => ({
  hashPassword: vi.fn(async (password: string) => `hashed-${password}`),
  verifyPassword: verifyPasswordMock,
  signAccessToken: vi.fn(() => "signed-test-token"),
  verifyAccessToken: vi.fn(() => ({ id: "user-1", clinicId: "clinic-1", role: "therapist", name: "Dr. Lane" })),
}));

async function loadApp() {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = "postgres://test:test@localhost:5432/test";
  process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";
  process.env.CORS_ORIGIN = "http://localhost:8080";
  const { createApp } = await import("../index.ts");
  return createApp();
}

const account = {
  id: "user-1",
  clinic_id: "clinic-1",
  role: "therapist",
  name: "Dr. Lane",
  password_hash: "hash",
  credential_status: "active",
  can_manage_admins: false,
  session_version: 0,
  failed_login_attempts: 4,
  locked_until: null,
};

beforeEach(() => {
  queryMock.mockReset();
  verifyPasswordMock.mockReset();
});

describe("persistent account lockout", () => {
  it("returns 429 while the account lockout timestamp is active", async () => {
    queryMock.mockResolvedValue({
      rows: [{ ...account, failed_login_attempts: 5, locked_until: new Date(Date.now() + 60_000) }],
    });
    const app = await loadApp();

    await request(app)
      .post("/api/auth/login")
      .send({ identifier: "therapist@example.com", password: "wrong-password" })
      .expect(429);

    expect(verifyPasswordMock).not.toHaveBeenCalled();
  });

  it("increments the persistent failure counter after an invalid password", async () => {
    queryMock.mockResolvedValue({ rows: [account] });
    verifyPasswordMock.mockResolvedValue(false);
    const app = await loadApp();

    await request(app)
      .post("/api/auth/login")
      .send({ identifier: "therapist@example.com", password: "wrong-password" })
      .expect(401);

    const failureUpdate = queryMock.mock.calls.find(([sql]) =>
      String(sql).includes("failed_login_attempts = failed_login_attempts + 1")
    );
    expect(failureUpdate).toBeTruthy();
    expect(String(failureUpdate?.[0])).toContain("failed_login_attempts + 1 >= 5");
  });
});
