import { beforeEach, describe, expect, it, vi } from "vitest";
import express, { Request, Response, NextFunction } from "express";
import request from "supertest";

const mocks = vi.hoisted(() => ({
  transactionQueryMock: vi.fn(),
  queryMock: vi.fn(),
}));

vi.mock("../db.ts", () => ({
  query: mocks.queryMock,
  withTransaction: (operation: (client: { query: typeof mocks.transactionQueryMock }) => Promise<unknown>) =>
    operation({ query: mocks.transactionQueryMock }),
}));

let currentRole: "therapist" | "parent" = "therapist";

vi.mock("../middleware.ts", () => ({
  requireAuth: (req: Request, _res: Response, next: NextFunction) => {
    req.user = {
      id: "user-1",
      clinicId: "clinic-1",
      role: currentRole,
      name: "Test user",
      sessionVersion: 0,
    } as Request["user"];
    next();
  },
  requireRole: (..._roles: string[]) => (_req: Request, _res: Response, next: NextFunction) => next(),
}));

const { childDataRoutes } = await import("../routes/childData.ts");
const app = express();
app.use(express.json());
app.use("/api", childDataRoutes);

const childId = "11111111-1111-4111-8111-111111111111";
const assignmentId = "22222222-2222-4222-8222-222222222222";

describe("child activity event provenance", () => {
  beforeEach(() => {
    currentRole = "therapist";
    vi.clearAllMocks();
  });

  it("stores actor and assignment/game provenance after verifying child ownership", async () => {
    mocks.transactionQueryMock
      .mockResolvedValueOnce({ rows: [{ clinic_id: "clinic-1" }] })
      .mockResolvedValueOnce({ rows: [{ id: assignmentId }] })
      .mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .post(`/api/children/${childId}/events`)
      .send({
        type: "response_mode",
        detail: "AAC",
        assignmentId,
        gameId: "matching-game",
      });

    expect(response.status).toBe(201);
    expect(mocks.transactionQueryMock.mock.calls[1][0]).toMatch(/child_id = \$2[\s\S]*clinic_id = \$3[\s\S]*game_ids @> ARRAY\[\$4\]::text\[\]/);
    expect(mocks.transactionQueryMock.mock.calls[2][0]).toMatch(/actor_user_id, actor_role, assignment_id, game_id/);
    expect(mocks.transactionQueryMock.mock.calls[2][1]).toEqual([
      "clinic-1",
      childId,
      "response_mode",
      "AAC",
      "user-1",
      "therapist",
      assignmentId,
      "matching-game",
    ]);
  });

  it("rejects an assignment that belongs to another child or clinic", async () => {
    mocks.transactionQueryMock
      .mockResolvedValueOnce({ rows: [{ clinic_id: "clinic-1" }] })
      .mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .post(`/api/children/${childId}/events`)
      .send({ type: "breathing_break", assignmentId, gameId: "matching-game" });

    expect(response.status).toBe(404);
    expect(mocks.transactionQueryMock).toHaveBeenCalledTimes(2);
  });

  it("requires an assignment when a game ID is supplied", async () => {
    const response = await request(app)
      .post(`/api/children/${childId}/events`)
      .send({ type: "response_mode", gameId: "matching-game" });

    expect(response.status).toBe(400);
    expect(mocks.transactionQueryMock).not.toHaveBeenCalled();
  });

  it("keeps legacy events valid without activity context", async () => {
    mocks.transactionQueryMock
      .mockResolvedValueOnce({ rows: [{ clinic_id: "clinic-1" }] })
      .mockResolvedValueOnce({ rows: [] });

    const response = await request(app)
      .post(`/api/children/${childId}/events`)
      .send({ type: "legacy_event", detail: "Older producer" });

    expect(response.status).toBe(201);
    expect(mocks.transactionQueryMock).toHaveBeenCalledTimes(2);
    expect(mocks.transactionQueryMock.mock.calls[1][1]).toEqual([
      "clinic-1",
      childId,
      "legacy_event",
      "Older producer",
      "user-1",
      "therapist",
      null,
      null,
    ]);
  });
});
