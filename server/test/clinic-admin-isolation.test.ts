import { beforeEach, describe, expect, it, vi } from "vitest";
import express, { Request, Response, NextFunction } from "express";
import request from "supertest";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  transactionQuery: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("../db.ts", () => ({
  query: mocks.query,
  withTransaction: (operation: (client: { query: typeof mocks.transactionQuery }) => Promise<unknown>) =>
    operation({ query: mocks.transactionQuery }),
}));
vi.mock("../audit.ts", () => ({ writeAudit: mocks.audit }));
vi.mock("../middleware.ts", () => ({
  requireAuth: (req: Request, _res: Response, next: NextFunction) => {
    req.user = {
      id: "admin-clinic-1",
      clinicId: "clinic-1",
      role: "admin",
      name: "Clinic Admin",
      sessionVersion: 0,
    } as Request["user"];
    next();
  },
  requireRole: (...roles: string[]) => (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    return next();
  },
}));

const childrenRoutes = (await import("../routes/children.ts")).default;
const assignmentsRoutes = (await import("../routes/assignments.ts")).default;
const sessionsRoutes = (await import("../routes/sessions.ts")).default;

const app = express();
app.use(express.json());
app.use("/api/children", childrenRoutes);
app.use("/api/assignments", assignmentsRoutes);
app.use("/api/sessions", sessionsRoutes);

const foreignChildId = "33333333-3333-4333-8333-333333333333";

describe("clinic administrator tenant isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.audit.mockResolvedValue(undefined);
  });

  it("limits the child directory to the administrator's current clinic", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ id: "clinic-1-child" }] });
    const response = await request(app).get("/api/children").expect(200);

    expect(response.body.children).toHaveLength(1);
    expect(mocks.query.mock.calls[0][0]).toMatch(/WHERE clinic_id = \$1/);
    expect(mocks.query.mock.calls[0][1]).toEqual(["clinic-1", false]);
  });

  it("limits the assignment list to the administrator's current clinic", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ id: "clinic-1-assignment" }] });
    const response = await request(app).get("/api/assignments").expect(200);

    expect(response.body.assignments).toHaveLength(1);
    expect(mocks.query.mock.calls[0][0]).toMatch(/FROM assignments WHERE clinic_id = \$1/);
    expect(mocks.query.mock.calls[0][1]).toEqual(["clinic-1"]);
  });

  it("limits the therapist session history to the administrator's current clinic", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ id: "clinic-1-session" }] });
    const response = await request(app).get("/api/sessions").expect(200);

    expect(response.body.sessions).toHaveLength(1);
    expect(mocks.query.mock.calls[0][0]).toMatch(/WHERE ts\.clinic_id = \$1/);
    expect(mocks.query.mock.calls[0][1]).toEqual(["clinic-1", null]);
  });

  it("does not let an administrator create a session for a child in another clinic", async () => {
    mocks.transactionQuery.mockResolvedValueOnce({ rows: [] });
    const response = await request(app).post("/api/sessions").send({
      childId: foreignChildId,
      sessionType: "therapy",
      title: "Cross-clinic attempt",
      notes: "",
      homework: "",
    }).expect(404);

    expect(response.body.error).toMatch(/child not found/i);
    expect(mocks.transactionQuery.mock.calls[0][0]).toMatch(/WHERE id = \$1 AND clinic_id = \$2/);
    expect(mocks.transactionQuery.mock.calls[0][1]).toEqual([foreignChildId, "clinic-1"]);
    expect(mocks.transactionQuery.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO therapist_sessions"))).toBe(false);
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it("uses the authenticated clinic scope instead of accepting a clinic id from query parameters", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get("/api/children?clinicId=clinic-2").expect(200);

    expect(mocks.query.mock.calls[0][1]).toEqual(["clinic-1", false]);
    expect(mocks.query.mock.calls[0][0]).not.toMatch(/clinicId.*req\.query/i);
  });
});
