// @vitest-environment node
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const queryMock = vi.hoisted(() => vi.fn());
const transactionQueryMock = vi.hoisted(() => vi.fn());
const withTransactionMock = vi.hoisted(() => vi.fn());
const writeAuditMock = vi.hoisted(() => vi.fn());
const isEligibleAssignmentGameMock = vi.hoisted(() => vi.fn(async () => true));
const insertIds = vi.hoisted(() => ({ next: 0 }));

vi.mock("../db.ts", () => ({
  query: queryMock,
  withTransaction: withTransactionMock,
  pool: { connect: vi.fn() },
}));
vi.mock("../audit.ts", () => ({ writeAudit: writeAuditMock }));
vi.mock("../gameEligibility.ts", () => ({ isEligibleAssignmentGame: isEligibleAssignmentGameMock }));
vi.mock("../middleware.ts", () => ({
  requireAuth: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    req.user = {
      id: "11111111-1111-4111-8111-111111111111",
      clinicId: "22222222-2222-4222-8222-222222222222",
      role: "admin",
      name: "Test Admin",
      sessionVersion: 0,
    };
    next();
  },
  requireRole: (...roles: string[]) => (req: express.Request, res: express.Response, next: express.NextFunction) =>
    req.user && roles.includes(req.user.role) ? next() : res.status(403).json({ error: "Insufficient permissions" }),
}));

const assignmentsRoute = (await import("../routes/assignments.ts")).default;
const childId = "33333333-3333-4333-8333-333333333333";
const familyUserId = "44444444-4444-4444-8444-444444444444";

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/assignments", assignmentsRoute);
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  });
  return app;
}

function assignment(overrides: Record<string, unknown> = {}) {
  return {
    childId,
    assignedFamilyUserId: familyUserId,
    type: "homework",
    gameIds: ["game-1"],
    difficulty: "easy",
    mode: "shared",
    notes: "",
    dueDate: "2026-11-20",
    skillFocus: ["attention"],
    supportLevel: "moderate",
    ...overrides,
  };
}

beforeEach(() => {
  queryMock.mockReset();
  transactionQueryMock.mockReset();
  writeAuditMock.mockReset();
  isEligibleAssignmentGameMock.mockReset();
  isEligibleAssignmentGameMock.mockResolvedValue(true);
  insertIds.next = 0;
  withTransactionMock.mockReset();
  withTransactionMock.mockImplementation(async (operation: (client: { query: typeof transactionQueryMock }) => Promise<unknown>) =>
    operation({ query: transactionQueryMock })
  );
  transactionQueryMock.mockImplementation(async (sql: string) => {
    if (sql.includes("SELECT id FROM children")) return { rows: [{ id: childId }] };
    if (sql.includes("SELECT 1 FROM family_child_links")) return { rowCount: 1, rows: [{ "?column?": 1 }] };
    if (sql.includes("INSERT INTO assignments")) {
      insertIds.next += 1;
      return { rows: [{ id: `assignment-${insertIds.next}` }] };
    }
    return { rows: [] };
  });
});

describe("atomic assignment batches", () => {
  it("creates all monthly assignments in one transaction", async () => {
    const response = await request(buildApp())
      .post("/api/assignments/batch")
      .send({ assignments: [1, 2, 3, 4].map((week) => assignment({ notes: `Week ${week}` })) })
      .expect(201);

    expect(response.body.ids).toEqual(["assignment-1", "assignment-2", "assignment-3", "assignment-4"]);
    expect(transactionQueryMock.mock.calls.filter(([sql]) => String(sql).includes("INSERT INTO assignments"))).toHaveLength(4);
    expect(writeAuditMock).toHaveBeenCalledTimes(4);
  });

  it("rejects an ineligible game before creating a single assignment", async () => {
    isEligibleAssignmentGameMock.mockResolvedValue(false);

    const response = await request(buildApp())
      .post("/api/assignments")
      .send(assignment())
      .expect(400);

    expect(response.body.error).toContain("not eligible");
    expect(transactionQueryMock.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO assignments"))).toBe(false);
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("rejects an ineligible game in a batch before inserting any assignment", async () => {
    isEligibleAssignmentGameMock.mockResolvedValue(false);

    const response = await request(buildApp())
      .post("/api/assignments/batch")
      .send({ assignments: [assignment(), assignment({ dueDate: "2026-11-27" })] })
      .expect(400);

    expect(response.body.error).toContain("not eligible");
    expect(transactionQueryMock.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO assignments"))).toBe(false);
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("creates nothing when an assigned family member is not linked", async () => {
    transactionQueryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id FROM children")) return { rows: [{ id: childId }] };
      if (sql.includes("SELECT 1 FROM family_child_links")) return { rowCount: 0, rows: [] };
      return { rows: [] };
    });

    await request(buildApp())
      .post("/api/assignments/batch")
      .send({ assignments: [assignment()] })
      .expect(404);

    expect(transactionQueryMock.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO assignments"))).toBe(false);
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("rejects duplicate game IDs in a single assignment before opening a transaction", async () => {
    await request(buildApp())
      .post("/api/assignments")
      .send(assignment({ gameIds: ["game-1", "game-1"] }))
      .expect(400);

    expect(withTransactionMock).not.toHaveBeenCalled();
  });

  it("rejects duplicate game IDs in any assignment in a batch before opening a transaction", async () => {
    await request(buildApp())
      .post("/api/assignments/batch")
      .send({ assignments: [assignment({ gameIds: ["game-1", "game-1"] })] })
      .expect(400);

    expect(withTransactionMock).not.toHaveBeenCalled();
  });

  it("rejects a batch larger than four assignments", async () => {
    await request(buildApp())
      .post("/api/assignments/batch")
      .send({ assignments: [1, 2, 3, 4, 5].map(() => assignment()) })
      .expect(400);

    expect(withTransactionMock).not.toHaveBeenCalled();
  });

  it("rejects impossible calendar dates before opening a transaction", async () => {
    await request(buildApp())
      .post("/api/assignments/batch")
      .send({ assignments: [assignment({ dueDate: "2026-02-31" })] })
      .expect(400);

    expect(withTransactionMock).not.toHaveBeenCalled();
  });

  it("records a family game result and recalculates assignment completion in the same transaction", async () => {
    const submission = {
      submissionId: "55555555-5555-4555-8555-555555555555",
      gameId: "game-1",
      durationSeconds: 35,
      score: 80,
      interactions: 5,
      metrics: { trials: 4, correctTrials: 3, accuracy: 75 },
    };
    transactionQueryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM assignments") && sql.includes("FOR UPDATE OF assignments, children")) {
        return { rows: [{
          id: "assignment-1",
          child_id: childId,
          game_ids: ["game-1", "game-2"],
          therapist_approval: "approved",
          child_archived: false,
        }] };
      }
      if (sql.includes("FROM game_results") && sql.includes("WHERE submission_id = $1")) {
        return { rows: [] };
      }
      if (sql.includes("INSERT INTO game_results")) {
        return { rows: [{ id: "result-1", review_status: "pending" }] };
      }
      return { rows: [] };
    });

    const response = await request(buildApp())
      .post("/api/assignments/assignment-1/results")
      .send(submission)
      .expect(201);

    expect(response.body).toMatchObject({
      assignmentId: "assignment-1",
      gameId: "game-1",
      resultId: "result-1",
      submissionId: submission.submissionId,
      reviewStatus: "pending",
      replayed: false,
    });
    const statusUpdate = transactionQueryMock.mock.calls.find(([sql]) =>
      String(sql).includes("UPDATE assignments")
    );
    expect(statusUpdate).toBeDefined();
    expect(String(statusUpdate?.[0])).toContain("count(DISTINCT gr.game_id)");
    expect(String(statusUpdate?.[0])).toContain("cardinality(assignments.game_ids)");
    expect(String(statusUpdate?.[0])).toContain("gr.review_status IN ('pending', 'accepted', 'legacy_unreviewed')");
    expect(writeAuditMock).toHaveBeenCalledTimes(1);
  });

  it("replays a previously saved game result without inserting or auditing it twice", async () => {
    const submission = {
      submissionId: "66666666-6666-4666-8666-666666666666",
      gameId: "game-1",
      durationSeconds: 35,
      score: 80,
      interactions: 5,
      metrics: { trials: 4, correctTrials: 3, accuracy: 75 },
    };
    transactionQueryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("FROM assignments") && sql.includes("FOR UPDATE OF assignments, children")) {
        return { rows: [{
          id: "assignment-1",
          child_id: childId,
          game_ids: ["game-1"],
          therapist_approval: "approved",
          child_archived: false,
        }] };
      }
      if (sql.includes("FROM game_results") && sql.includes("WHERE submission_id = $1")) {
        return { rows: [{
          id: "result-1",
          assignment_id: "assignment-1",
          child_id: childId,
          game_id: "game-1",
          duration_seconds: submission.durationSeconds,
          score: submission.score,
          interactions: submission.interactions,
          same_metrics: true,
          submitted_by: "11111111-1111-4111-8111-111111111111",
          submitted_by_role: "admin",
          review_status: "pending",
        }] };
      }
      return { rows: [] };
    });

    const response = await request(buildApp())
      .post("/api/assignments/assignment-1/results")
      .send(submission)
      .expect(200);

    expect(response.body).toMatchObject({
      assignmentId: "assignment-1",
      resultId: "result-1",
      submissionId: submission.submissionId,
      reviewStatus: "pending",
      replayed: true,
    });
    expect(transactionQueryMock.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO game_results"))).toBe(false);
    expect(transactionQueryMock.mock.calls.some(([sql]) => String(sql).includes("UPDATE assignments"))).toBe(false);
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("treats a repeated accepted decision as an idempotent replay", async () => {
    transactionQueryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT gr.id, gr.review_status")) {
        return { rows: [{ id: "result-1", review_status: "accepted", game_ids: ["game-1"] }] };
      }
      return { rows: [] };
    });

    const response = await request(buildApp())
      .post("/api/assignments/assignment-1/results/result-1/review")
      .send({ decision: "accepted" })
      .expect(200);

    expect(response.body).toMatchObject({
      assignmentId: "assignment-1",
      resultId: "result-1",
      reviewStatus: "accepted",
      replayed: true,
    });
    expect(transactionQueryMock.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO game_result_reviews"))).toBe(false);
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("does not allow a repeated request to change an already-final decision", async () => {
    transactionQueryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT gr.id, gr.review_status")) {
        return { rows: [{ id: "result-1", review_status: "accepted", game_ids: ["game-1"] }] };
      }
      return { rows: [] };
    });

    await request(buildApp())
      .post("/api/assignments/assignment-1/results/result-1/review")
      .send({ decision: "rejected", rationale: "Changed decision" })
      .expect(409);

    expect(transactionQueryMock.mock.calls.some(([sql]) => String(sql).includes("INSERT INTO game_result_reviews"))).toBe(false);
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("recalculates assignment completion after a result is rejected", async () => {
    transactionQueryMock.mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT gr.id, gr.review_status")) {
        return { rows: [{ id: "result-1", review_status: "pending", game_ids: ["game-1"] }] };
      }
      return { rows: [] };
    });

    await request(buildApp())
      .post("/api/assignments/assignment-1/results/result-1/review")
      .send({ decision: "rejected", rationale: "Needs another attempt" })
      .expect(200);

    const statusUpdate = transactionQueryMock.mock.calls.find(([sql]) =>
      String(sql).includes("UPDATE assignments")
    );
    expect(statusUpdate).toBeDefined();
    expect(String(statusUpdate?.[0])).toContain("gr.review_status IN ('pending', 'accepted', 'legacy_unreviewed')");
    expect(writeAuditMock).toHaveBeenCalledTimes(1);
  });
});
