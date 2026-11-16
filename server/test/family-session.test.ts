// @vitest-environment node
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const queryMock = vi.hoisted(() => vi.fn());

vi.mock("../db.ts", () => ({ query: queryMock }));
vi.mock("../middleware.ts", () => ({
  requireAuth: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    req.user = {
      id: "11111111-1111-4111-8111-111111111111",
      clinicId: "22222222-2222-4222-8222-222222222222",
      role: "parent",
      name: "Family",
      sessionVersion: 0,
    };
    next();
  },
  requireRole: (...roles: string[]) => (req: express.Request, res: express.Response, next: express.NextFunction) =>
    req.user && roles.includes(req.user.role) ? next() : res.status(403).json({ error: "Insufficient permissions" }),
}));

const familySessionRoute = (await import("../routes/familySession.ts")).default;

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/family", familySessionRoute);
  return app;
}

beforeEach(() => {
  queryMock.mockReset();
  queryMock.mockResolvedValue({ rows: [] });
});

describe("family session data", () => {
  it("only returns approved assignments and includes result review status", async () => {
    await request(buildApp()).get("/api/family/session").expect(200);

    expect(queryMock).toHaveBeenCalledTimes(2);
    const assignmentQuery = queryMock.mock.calls[1][0] as string;
    expect(assignmentQuery).toContain("assignments.therapist_approval IN ('approved', 'adjusted')");
    expect(assignmentQuery).toContain("'reviewStatus', gr.review_status");
  });
});
