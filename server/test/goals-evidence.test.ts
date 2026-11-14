import { beforeEach, describe, expect, it, vi } from "vitest";
import express, { Request, Response, NextFunction } from "express";
import request from "supertest";

const mocks = vi.hoisted(() => ({
  transactionQueryMock: vi.fn(),
  queryMock: vi.fn(),
  auditMock: vi.fn(),
}));

vi.mock("../db.ts", () => ({
  query: mocks.queryMock,
  withTransaction: (operation: (client: { query: typeof mocks.transactionQueryMock }) => Promise<unknown>) =>
    operation({ query: mocks.transactionQueryMock }),
}));
vi.mock("../audit.ts", () => ({ writeAudit: mocks.auditMock }));
vi.mock("../middleware.ts", () => ({
  requireAuth: (req: Request, _res: Response, next: NextFunction) => {
    req.user = { id: "staff-1", clinicId: "clinic-1", role: "therapist", name: "Therapist", sessionVersion: 0 } as Request["user"];
    next();
  },
  requireRole: (..._roles: string[]) => (_req: Request, _res: Response, next: NextFunction) => next(),
}));

const router = (await import("../routes/goals.ts")).default;
const app = express();
app.use(express.json());
app.use("/api/goals", router);

const goalId = "11111111-1111-4111-8111-111111111111";
const evidenceId = "22222222-2222-4222-8222-222222222222";

describe("therapy goal evidence workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auditMock.mockResolvedValue(undefined);
  });

  it("requires rationale and supporting evidence before marking a goal achieved", async () => {
    const response = await request(app).patch(`/api/goals/${goalId}/status`).send({ status: "achieved" });
    expect(response.status).toBe(400);
    expect(mocks.transactionQueryMock).not.toHaveBeenCalled();
  });

  it("rejects evidence that belongs to another goal", async () => {
    mocks.transactionQueryMock
      .mockResolvedValueOnce({ rows: [{ id: goalId }] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await request(app).patch(`/api/goals/${goalId}/status`).send({
      status: "achieved", rationale: "Observed across repeated opportunities.", evidenceId,
    });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/belong to this goal/i);
    expect(mocks.transactionQueryMock).toHaveBeenCalledTimes(2);
  });

  it("marks a goal achieved only with evidence attached to that goal and clinic", async () => {
    mocks.transactionQueryMock
      .mockResolvedValueOnce({ rows: [{ id: goalId }] })
      .mockResolvedValueOnce({ rows: [{ id: evidenceId }] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await request(app).patch(`/api/goals/${goalId}/status`).send({
      status: "achieved", rationale: "Criteria met across three reviewed observations.", evidenceId,
    });
    expect(response.status).toBe(200);
    expect(mocks.transactionQueryMock.mock.calls[1][1]).toEqual([evidenceId, goalId, "clinic-1"]);
    expect(mocks.transactionQueryMock.mock.calls[2][0]).toMatch(/UPDATE therapy_goals/);
    expect(mocks.auditMock).toHaveBeenCalled();
  });

  it("records dated evidence with authenticated actor provenance", async () => {
    mocks.transactionQueryMock
      .mockResolvedValueOnce({ rows: [{ id: goalId, child_id: "child-1" }] })
      .mockResolvedValueOnce({ rows: [{ id: evidenceId }] });
    const response = await request(app).post(`/api/goals/${goalId}/evidence`).send({
      evidenceType: "therapist_observation",
      observedAt: "2026-11-14T09:30:00.000Z",
      setting: "Clinic play room",
      measure: "3 of 4 opportunities with gestural prompt",
      summary: "Observed during a familiar shared-play activity.",
    });
    expect(response.status).toBe(201);
    expect(mocks.transactionQueryMock.mock.calls[1][0]).toMatch(/actor_user_id, actor_role/);
    expect(mocks.transactionQueryMock.mock.calls[1][1]).toEqual([
      goalId, "child-1", "clinic-1", "therapist_observation",
      "2026-11-14T09:30:00.000Z", "Clinic play room",
      "3 of 4 opportunities with gestural prompt",
      "Observed during a familiar shared-play activity.", "staff-1", "therapist", null, null,
    ]);
  });

  it("rejects a reviewed activity unless its result is accepted for the same child and clinic", async () => {
    mocks.transactionQueryMock
      .mockResolvedValueOnce({ rows: [{ id: goalId, child_id: "child-1" }] })
      .mockResolvedValueOnce({ rows: [] });
    const response = await request(app).post(`/api/goals/${goalId}/evidence`).send({
      evidenceType: "reviewed_activity",
      gameResultId: "33333333-3333-4333-8333-333333333333",
      observedAt: "2026-11-14T09:30:00.000Z",
      setting: "Clinic play room",
      measure: "Accepted activity record; score 72",
      summary: "Therapist reviewed the accepted activity result.",
    });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/accepted result for this child and clinic/i);
    expect(mocks.transactionQueryMock).toHaveBeenCalledTimes(2);
  });

  it("stores a linked accepted result and its assignment", async () => {
    const gameResultId = "33333333-3333-4333-8333-333333333333";
    const assignmentId = "44444444-4444-4444-8444-444444444444";
    mocks.transactionQueryMock
      .mockResolvedValueOnce({ rows: [{ id: goalId, child_id: "child-1" }] })
      .mockResolvedValueOnce({ rows: [{ assignment_id: assignmentId }] })
      .mockResolvedValueOnce({ rows: [{ id: evidenceId }] });
    const response = await request(app).post(`/api/goals/${goalId}/evidence`).send({
      evidenceType: "reviewed_activity", gameResultId,
      observedAt: "2026-11-14T09:30:00.000Z",
      setting: "Clinic play room",
      measure: "Accepted activity record; score 72",
      summary: "Therapist reviewed the accepted activity result.",
    });
    expect(response.status).toBe(201);
    expect(mocks.transactionQueryMock.mock.calls[1][0]).toMatch(/review_status = 'accepted'/);
    expect(mocks.transactionQueryMock.mock.calls[2][0]).toMatch(/assignment_id, game_result_id/);
    expect(mocks.transactionQueryMock.mock.calls[2][1]).toEqual([
      goalId, "child-1", "clinic-1", "reviewed_activity",
      "2026-11-14T09:30:00.000Z", "Clinic play room",
      "Accepted activity record; score 72",
      "Therapist reviewed the accepted activity result.",
      "staff-1", "therapist", assignmentId, gameResultId,
    ]);
  });

  it("rejects malformed evidence without writing to the database", async () => {
    const response = await request(app).post(`/api/goals/${goalId}/evidence`).send({
      evidenceType: "made_up", observedAt: "not-a-date", setting: "", measure: "", summary: "",
    });
    expect(response.status).toBe(400);
    expect(mocks.transactionQueryMock).not.toHaveBeenCalled();
  });

  it("lists evidence only through the goal and clinic-scoped query", async () => {
    mocks.queryMock.mockResolvedValueOnce({ rows: [{ id: evidenceId, goal_id: goalId }] });
    const response = await request(app).get(`/api/goals/${goalId}/evidence`);
    expect(response.status).toBe(200);
    expect(response.body.evidence).toHaveLength(1);
    expect(mocks.queryMock.mock.calls[0][0]).toMatch(/LEFT JOIN game_results gr/);
    expect(mocks.queryMock.mock.calls[0][0]).toMatch(/children\.clinic_id = \$2/);
    expect(mocks.queryMock.mock.calls[0][1]).toEqual([goalId, "clinic-1"]);
  });
});
