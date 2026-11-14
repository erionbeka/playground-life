import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import express, { Request, Response, NextFunction } from "express";
import request from "supertest";
import { researchRoutes } from "../routes/research.ts";
import { query } from "../db.ts";
import { writeAudit } from "../audit.ts";
import { config } from "../config.ts";

vi.mock("../db.ts", () => ({
  query: vi.fn(),
}));

vi.mock("../audit.ts", () => ({
  writeAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../middleware.ts", () => ({
  requireAuth: (req: Request, _res: Response, next: NextFunction) => {
    req.user = { id: "admin-1", clinicId: "clinic-1", role: "admin", name: "Admin", sessionVersion: 0 };
    next();
  },
  requireRole: (..._roles: string[]) => (req: Request, _res: Response, next: NextFunction) => {
    req.user = req.user || { id: "admin-1", clinicId: "clinic-1", role: "admin", name: "Admin", sessionVersion: 0 };
    next();
  },
}));

const app = express();
app.use(express.json());
app.use("/research", researchRoutes);

const child = {
  id: "11111111-1111-4111-8111-111111111111",
  birth_date: "2020-01-16",
  notes: "private caregiver note",
  diagnosis: "private diagnosis",
};

const acceptedResult = {
  assignment_id: "22222222-2222-4222-8222-222222222222",
  child_id: child.id,
  submission_id: "33333333-3333-4333-8333-333333333333",
  game_id: "game-195",
  review_status: "accepted",
  submitted_by_role: "parent",
  reviewer_role: "therapist",
  reviewed_at: "2026-01-16T09:00:00.000Z",
  child_birth_date: child.birth_date,
  completed_at: "2026-01-15T12:00:00.000Z",
  duration_seconds: 90,
  score: 80,
  interactions: 12,
  metrics: {
    engine: "matching",
    contentVersion: "v2.1.0",
    observations: ["private observation"],
    trace: {
      schemaVersion: "1.0.0",
      provenance: { engine: "matching", contentVersion: "v2.1.0", activityId: "game-195" },
      events: [{ type: "help-request", detail: "private event detail", at: 10 }],
      trials: [{ stimulus: "apple", options: ["apple", "pear"], correct: true }],
    },
    sessionEvents: [{ type: "pause", detail: "private session event detail" }],
    custom: { comments: ["private nested comment"], count: 2 },
  },
  skill_scores: { communication: 75 },
};

function queueExportQueries(resultRows = [acceptedResult]) {
  vi.mocked(query)
    .mockResolvedValueOnce({ rows: [child] } as unknown as Awaited<ReturnType<typeof query>>)
    .mockResolvedValueOnce({ rows: resultRows } as unknown as Awaited<ReturnType<typeof query>>)
    .mockResolvedValueOnce({ rows: [{ id: "44444444-4444-4444-8444-444444444444" }] } as unknown as Awaited<ReturnType<typeof query>>);
}

describe("Research export endpoint", () => {
  const originalExportEnabled = config.RESEARCH_EXPORT_ENABLED;

  beforeEach(() => {
    config.RESEARCH_EXPORT_ENABLED = true;
    vi.clearAllMocks();
  });

  afterEach(() => {
    config.RESEARCH_EXPORT_ENABLED = originalExportEnabled;
    vi.resetAllMocks();
  });

  it("blocks research exports until the approval gate is explicitly enabled", async () => {
    config.RESEARCH_EXPORT_ENABLED = false;

    const res = await request(app).post("/research/export").send({ clinicId: "clinic-1" });

    expect(res.status).toBe(503);
    expect(res.body.error).toContain("pilot approvals");
    expect(query).not.toHaveBeenCalled();
  });

  it("requires clinicId in request body", async () => {
    const res = await request(app).post("/research/export").send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("clinicId is required");
  });

  it("rejects cross-clinic access", async () => {
    const res = await request(app).post("/research/export").send({ clinicId: "clinic-2" });
    expect(res.status).toBe(403);
    expect(query).not.toHaveBeenCalled();
  });

  it("rejects non-boolean free-text flags instead of treating truthy strings as consent", async () => {
    const res = await request(app)
      .post("/research/export")
      .send({ clinicId: "clinic-1", includeFreeText: "false" });

    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it("returns an empty export when no children have auditable active consent", async () => {
    vi.mocked(query)
      .mockResolvedValueOnce({ rows: [] } as unknown as Awaited<ReturnType<typeof query>>)
      .mockResolvedValueOnce({ rows: [{ id: "44444444-4444-4444-8444-444444444444" }] } as unknown as Awaited<ReturnType<typeof query>>);

    const res = await request(app).post("/research/export").send({ clinicId: "clinic-1" });

    expect(res.status).toBe(200);
    expect(res.body.children).toEqual([]);
    expect(res.body.gameResults).toEqual([]);
    expect(res.body.exportId).toBe("export_44444444-4444-4444-8444-444444444444");
    expect(res.body.dataDictionary.version).toBe("1.1.0");
    expect(String(vi.mocked(query).mock.calls[0][0])).toContain("research_consent_at IS NOT NULL");
    expect(String(vi.mocked(query).mock.calls[1][0])).toContain("RETURNING id");
    expect(writeAudit).toHaveBeenCalledWith(
      expect.anything(),
      "research_exported",
      "research",
      "44444444-4444-4444-8444-444444444444",
      expect.objectContaining({ children: 0, gameResults: 0 }),
    );
  });

  it("exports accepted results only and includes de-identified result provenance", async () => {
    queueExportQueries();

    const res = await request(app).post("/research/export").send({ clinicId: "clinic-1" });

    expect(res.status).toBe(200);
    expect(res.body.gameResults).toHaveLength(1);
    expect(res.body.gameResults[0]).toMatchObject({
      gameId: "game-195",
      reviewStatus: "accepted",
      submittedByRole: "parent",
      reviewedByRole: "therapist",
      reviewedAt: "2026-01-16T09:00:00.000Z",
      ageMonthsAtSession: 71,
      provenance: {
        engine: "matching",
        contentVersion: "v2.1.0",
        schemaVersion: "1.0.0",
      },
    });
    expect(res.body.gameResults[0].assignmentId).toMatch(/^assignment_/);
    expect(res.body.gameResults[0].submissionId).toMatch(/^submission_/);
    const resultSql = String(vi.mocked(query).mock.calls[1][0]);
    expect(resultSql).toContain("gr.review_status = 'accepted'");
    expect(resultSql).toContain("gr.completed_at >= c.research_consent_at");
    expect(resultSql).toContain("JOIN LATERAL");
  });

  it("removes known nested free text while retaining structured trial data by default", async () => {
    queueExportQueries();

    const res = await request(app).post("/research/export").send({ clinicId: "clinic-1" });

    const childSql = String(vi.mocked(query).mock.calls[0][0]);
    expect(childSql).not.toContain("c.notes");
    expect(childSql).not.toContain("c.diagnosis");

    const metrics = res.body.gameResults[0].metrics;
    expect(metrics.observations).toBeUndefined();
    expect(metrics.trace.events[0].detail).toBeUndefined();
    expect(metrics.sessionEvents[0].detail).toBeUndefined();
    expect(metrics.custom.comments).toBeUndefined();
    expect(metrics.trace.trials[0]).toEqual({
      stimulus: "apple",
      options: ["apple", "pear"],
      correct: true,
    });
  });

  it("includes known free-text metric fields only when explicitly requested", async () => {
    queueExportQueries();

    const res = await request(app)
      .post("/research/export")
      .send({ clinicId: "clinic-1", includeFreeText: true });

    expect(res.status).toBe(200);
    const childSql = String(vi.mocked(query).mock.calls[0][0]);
    expect(childSql).toContain("c.notes");
    expect(childSql).toContain("c.diagnosis");
    expect(res.body.gameResults[0].metrics.observations).toEqual(["private observation"]);
    expect(res.body.gameResults[0].metrics.trace.events[0].detail).toBe("private event detail");
    expect(res.body.children[0].freeText).toBe("private caregiver note");
    expect(res.body.children[0].diagnosis).toBe("private diagnosis");
  });
});
