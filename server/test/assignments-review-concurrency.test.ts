// @vitest-environment node
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const transactionQueryMock = vi.hoisted(() => vi.fn());
const withTransactionMock = vi.hoisted(() => vi.fn());
const writeAuditMock = vi.hoisted(() => vi.fn());

vi.mock("../db.ts", () => ({
  query: vi.fn(),
  withTransaction: withTransactionMock,
  pool: { connect: vi.fn() },
}));
vi.mock("../audit.ts", () => ({ writeAudit: writeAuditMock }));
vi.mock("../gameEligibility.ts", () => ({ isEligibleAssignmentGame: vi.fn(async () => true) }));
vi.mock("../middleware.ts", () => ({
  requireAuth: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    req.user = {
      id: "11111111-1111-4111-8111-111111111111",
      clinicId: "22222222-2222-4222-8222-222222222222",
      role: "therapist",
      name: "Test Therapist",
      sessionVersion: 0,
    };
    next();
  },
  requireRole: (...roles: string[]) => (req: express.Request, res: express.Response, next: express.NextFunction) =>
    req.user && roles.includes(req.user.role) ? next() : res.status(403).json({ error: "Insufficient permissions" }),
}));

const assignmentsRoute = (await import("../routes/assignments.ts")).default;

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

describe("concurrent therapist result acceptance", () => {
  let reviewStatus: string;
  let reviewHistoryWrites: number;

  beforeEach(() => {
    reviewStatus = "pending";
    reviewHistoryWrites = 0;
    transactionQueryMock.mockReset();
    writeAuditMock.mockReset();
    withTransactionMock.mockReset();

    transactionQueryMock.mockImplementation(async (sql: string, params: unknown[] = []) => {
      if (sql.includes("SELECT gr.id, gr.review_status, assignments.game_ids")) {
        return {
          rows: [{
            id: "result-1",
            review_status: reviewStatus,
            game_ids: ["game-1"],
          }],
        };
      }
      if (sql.includes("INSERT INTO game_result_reviews")) {
        reviewHistoryWrites += 1;
        return { rows: [] };
      }
      if (sql.includes("UPDATE game_results")) {
        reviewStatus = String(params[0]);
        return { rows: [] };
      }
      return { rows: [] };
    });

    // Model PostgreSQL's row-lock serialization for transactions that review
    // the same result. The route's SELECT ... FOR UPDATE is the production lock.
    let transactionTail = Promise.resolve();
    withTransactionMock.mockImplementation(async (
      operation: (client: { query: typeof transactionQueryMock }) => Promise<unknown>
    ) => {
      const previous = transactionTail;
      let release!: () => void;
      transactionTail = new Promise<void>((resolve) => { release = resolve; });
      await previous;
      try {
        return await operation({ query: transactionQueryMock });
      } finally {
        release();
      }
    });
  });

  it("serializes rapid duplicate acceptance without duplicate review history or a server error", async () => {
    const app = buildApp();
    const url = "/api/assignments/assignment-1/results/result-1/review";
    const sendAcceptance = () => request(app).post(url).send({ decision: "accepted" });

    const responses = await Promise.all([sendAcceptance(), sendAcceptance()]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(responses.map((response) => response.body.reviewStatus)).toEqual(["accepted", "accepted"]);
    expect(responses.filter((response) => response.body.replayed === true)).toHaveLength(1);
    expect(reviewStatus).toBe("accepted");
    expect(reviewHistoryWrites).toBe(1);
    expect(writeAuditMock).toHaveBeenCalledTimes(1);
  });
});
