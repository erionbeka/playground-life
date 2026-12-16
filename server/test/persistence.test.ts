// @vitest-environment node
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const queryMock = vi.fn();
const transactionQueryMock = vi.fn();
const writeAuditMock = vi.fn();

vi.mock("../db.ts", () => ({
  query: (sql: string, params?: unknown[]) => {
    if (sql.includes("credential_status, session_version")) {
      const users: Record<string, {
        id: string;
        clinic_id: string;
        role: string;
        name: string;
        credential_status: string;
        session_version: number;
      }> = {
        "user-admin": { id: "user-admin", clinic_id: "clinic-1", role: "admin", name: "Admin", credential_status: "active", session_version: 0 },
      };
      const row = users[String(params?.[0])];
      return Promise.resolve({ rows: row ? [row] : [] });
    }
    return queryMock(sql, params);
  },
  withTransaction: (operation: (client: { query: typeof transactionQueryMock }) => Promise<unknown>) =>
    operation({ query: transactionQueryMock }),
  pool: {},
  closePool: vi.fn(),
}));
vi.mock("../audit.ts", () => ({ writeAudit: writeAuditMock }));
vi.mock("../auth.ts", () => ({
  hashPassword: vi.fn(async (password: string) => `hashed-${password}`),
  verifyPassword: vi.fn(async () => true),
  signAccessToken: vi.fn(() => "signed-test-token"),
  signMfaChallenge: vi.fn(() => "challenge-token"),
  verifyMfaChallenge: vi.fn(() => ({ userId: "user-1", sessionVersion: 0 })),
  verifyAccessToken: vi.fn(() => ({ id: "user-admin", clinicId: "clinic-1", role: "admin", name: "Admin", sessionVersion: 0 })),
}));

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
  transactionQueryMock.mockReset();
  writeAuditMock.mockReset();
});

describe("clinic records persist to the database", () => {
  it("inserts a therapist row when an admin creates a staff account", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: "user-9", name: "New Therapist", email: "n@example.com", role: "therapist" }] });

    const app = await loadApp();
    const response = await request(app)
      .post("/api/auth/staff")
      .set("Cookie", "access_token=admin-token")
      .set("Origin", "http://localhost:8080")
      .send({ role: "therapist", name: "New Therapist", email: "n@example.com", password: "CorrectHorseBatteryStaple1" })
      .expect(201);

    expect(response.body.user).toMatchObject({ id: "user-9", role: "therapist" });
    expect(queryMock.mock.calls[0][0]).toContain("INSERT INTO users");
    expect(queryMock.mock.calls[0][1]).toContain("n@example.com");
    expect(writeAuditMock).toHaveBeenCalledWith(expect.anything(), "staff_created", "staff", "user-9", { role: "therapist" });
  });

  it("inserts a child row when an admin adds a patient", async () => {
    transactionQueryMock.mockResolvedValueOnce({ rows: [{ id: "child-9" }] });

    const app = await loadApp();
    const response = await request(app)
      .post("/api/children")
      .set("Cookie", "access_token=admin-token")
      .set("Origin", "http://localhost:8080")
      .send({
        firstName: "Robin",
        displayName: "Robin",
        birthDate: `${new Date().getUTCFullYear() - 6}-01-01`,
        notes: "",
        personalizationProfile: {},
        skillProfile: {},
        progressionSettings: {},
      })
      .expect(201);

    expect(response.body).toEqual({ id: "child-9" });
    expect(transactionQueryMock.mock.calls[0][0]).toContain("INSERT INTO children");
  });

  it("rejects a child birth date outside the supported age range", async () => {
    const futureBirthDate = `${new Date().getUTCFullYear() + 1}-01-01`;
    const app = await loadApp();

    await request(app)
      .post("/api/children")
      .set("Cookie", "access_token=admin-token")
      .set("Origin", "http://localhost:8080")
      .send({
        firstName: "Robin",
        displayName: "Robin",
        birthDate: futureBirthDate,
        notes: "",
        personalizationProfile: {},
        skillProfile: {},
        progressionSettings: {},
      })
      .expect(400);

    expect(transactionQueryMock).not.toHaveBeenCalled();
  });
});
