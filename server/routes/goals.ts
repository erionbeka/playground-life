import { Router } from "express";
import { z } from "zod";
import { writeAudit } from "../audit.ts";
import { query, withTransaction } from "../db.ts";
import { requireAuth, requireRole } from "../middleware.ts";

const router = Router();

const goalSchema = z.object({
  childId: z.string().uuid(),
  domain: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(240),
  targetLevel: z.number().int().min(0).max(100),
  notes: z.string().max(2000).default(""),
});

const goalDefinitionSchema = z.object({
  operationalDefinition: z.string().trim().min(1).max(2000),
  measurementMethod: z.string().trim().min(1).max(500),
  baselineDescription: z.string().trim().min(1).max(2000),
  successCriteria: z.string().trim().min(1).max(2000),
});

const evidenceSchema = z.object({
  evidenceType: z.enum(["therapist_observation", "caregiver_report", "reviewed_activity", "other"]),
  gameResultId: z.string().uuid().optional(),
  observedAt: z.string().min(1).max(64).refine((value) => Number.isFinite(Date.parse(value))),
  setting: z.string().trim().min(1).max(160),
  measure: z.string().trim().min(1).max(240),
  summary: z.string().trim().min(1).max(2000),
}).refine((value) => value.evidenceType === "reviewed_activity" ? Boolean(value.gameResultId) : !value.gameResultId, {
  message: "A reviewed activity entry must link to one accepted game result.",
});

const goalStatusSchema = z.object({
  status: z.enum(["active", "paused", "achieved"]),
  rationale: z.string().trim().max(2000).optional(),
  evidenceId: z.string().uuid().optional(),
});

router.get("/", requireAuth, requireRole("admin", "therapist"), async (req, res) => {
  const result = await query(
    `SELECT goals.*
     FROM therapy_goals goals
     JOIN children ON children.id = goals.child_id
     WHERE children.clinic_id = $1
     ORDER BY goals.created_at DESC`,
    [req.user?.clinicId]
  );
  return res.json({ goals: result.rows });
});

router.post("/", requireAuth, requireRole("admin", "therapist"), async (req, res) => {
  const parsed = goalSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid goal payload" });

  const created = await withTransaction(async (client) => {
    const child = await client.query<{ id: string }>(
      `SELECT id FROM children
       WHERE id = $1 AND clinic_id = $2 AND archived_at IS NULL
       FOR UPDATE`,
      [parsed.data.childId, req.user?.clinicId]
    );
    if (!child.rows[0]) return null;

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO therapy_goals (child_id, domain, title, target_level, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [parsed.data.childId, parsed.data.domain, parsed.data.title, parsed.data.targetLevel, parsed.data.notes]
    );

    const goalId = inserted.rows[0].id;
    await writeAudit(req, "goal_created", "goal", goalId,
      { childId: parsed.data.childId, domain: parsed.data.domain }, client);
    return goalId;
  });

  if (!created) return res.status(404).json({ error: "Child not found" });
  return res.status(201).json({ id: created });
});

router.patch("/:id/definition", requireAuth, requireRole("admin", "therapist"), async (req, res) => {
  const parsed = goalDefinitionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid goal definition" });
  const goalId = String(req.params.id);

  const updated = await withTransaction(async (client) => {
    const locked = await client.query<{ id: string }>(
      `SELECT goals.id FROM therapy_goals goals
       JOIN children ON children.id = goals.child_id
       WHERE goals.id = $1 AND children.clinic_id = $2 AND children.archived_at IS NULL
       FOR UPDATE OF children, goals`,
      [goalId, req.user?.clinicId]
    );
    if (!locked.rows[0]) return false;

    await client.query(
      `UPDATE therapy_goals SET operational_definition = $1, measurement_method = $2,
       baseline_description = $3, success_criteria = $4, updated_at = now()
       WHERE id = $5`,
      [parsed.data.operationalDefinition, parsed.data.measurementMethod,
        parsed.data.baselineDescription, parsed.data.successCriteria, goalId]
    );
    await writeAudit(req, "goal_definition_updated", "goal", goalId, {}, client);
    return true;
  });

  if (!updated) return res.status(404).json({ error: "Goal not found" });
  return res.json({ id: goalId });
});

router.get("/:id/evidence", requireAuth, requireRole("admin", "therapist"), async (req, res) => {
  const result = await query(
    `SELECT evidence.*, gr.game_id AS linked_game_id, gr.score AS linked_game_score,
            gr.completed_at AS linked_game_completed_at
     FROM therapy_goal_evidence evidence
     LEFT JOIN game_results gr ON gr.id = evidence.game_result_id
     JOIN therapy_goals goals ON goals.id = evidence.goal_id
     JOIN children ON children.id = goals.child_id
     WHERE goals.id = $1 AND children.clinic_id = $2
     ORDER BY evidence.observed_at DESC, evidence.created_at DESC`,
    [req.params.id, req.user?.clinicId]
  );
  return res.json({ evidence: result.rows });
});

router.post("/:id/evidence", requireAuth, requireRole("admin", "therapist"), async (req, res) => {
  const parsed = evidenceSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid goal evidence" });
  const goalId = String(req.params.id);

  const created = await withTransaction(async (client) => {
    const goal = await client.query<{ id: string; child_id: string }>(
      `SELECT goals.id, goals.child_id
       FROM therapy_goals goals
       JOIN children ON children.id = goals.child_id
       WHERE goals.id = $1 AND children.clinic_id = $2 AND children.archived_at IS NULL
       FOR UPDATE OF children, goals`,
      [goalId, req.user?.clinicId]
    );
    if (!goal.rows[0]) return null;

    let assignmentId: string | null = null;
    if (parsed.data.evidenceType === "reviewed_activity" && parsed.data.gameResultId) {
      const acceptedResult = await client.query<{ assignment_id: string }>(
        `SELECT gr.assignment_id
         FROM game_results gr
         JOIN assignments ON assignments.id = gr.assignment_id
         WHERE gr.id = $1 AND gr.child_id = $2
           AND assignments.clinic_id = $3
           AND gr.review_status = 'accepted'
         FOR SHARE OF gr, assignments`,
        [parsed.data.gameResultId, goal.rows[0].child_id, req.user?.clinicId]
      );
      if (!acceptedResult.rows[0]) return "invalid_result" as const;
      assignmentId = acceptedResult.rows[0].assignment_id;
    }

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO therapy_goal_evidence
       (goal_id, child_id, clinic_id, evidence_type, observed_at, setting, measure, summary,
        actor_user_id, actor_role, assignment_id, game_result_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [goalId, goal.rows[0].child_id, req.user?.clinicId, parsed.data.evidenceType,
        parsed.data.observedAt, parsed.data.setting, parsed.data.measure, parsed.data.summary,
        req.user?.id, req.user?.role, assignmentId, parsed.data.gameResultId || null]
    );
    await writeAudit(req, "goal_evidence_recorded", "goal", goalId,
      { evidenceId: inserted.rows[0].id, evidenceType: parsed.data.evidenceType }, client);
    return inserted.rows[0].id;
  });

  if (created === "invalid_result") return res.status(400).json({ error: "Linked activity must be an accepted result for this child and clinic." });
  if (!created) return res.status(404).json({ error: "Goal not found" });
  return res.status(201).json({ id: created });
});

router.patch("/:id/status", requireAuth, requireRole("admin", "therapist"), async (req, res) => {
  const parsed = goalStatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid goal status payload" });
  if (parsed.data.status === "achieved" &&
      (!parsed.data.rationale || parsed.data.rationale.trim().length < 10 || !parsed.data.evidenceId)) {
    return res.status(400).json({ error: "Marking a goal achieved requires a rationale (at least 10 characters) and supporting evidence." });
  }
  const goalId = String(req.params.id);

  const updated = await withTransaction(async (client) => {
    const locked = await client.query<{ id: string }>(
      `SELECT goals.id
       FROM therapy_goals goals
       JOIN children ON children.id = goals.child_id
       WHERE goals.id = $1 AND children.clinic_id = $2 AND children.archived_at IS NULL
       FOR UPDATE OF children, goals`,
      [goalId, req.user?.clinicId]
    );
    if (!locked.rows[0]) return "missing" as const;

    if (parsed.data.status === "achieved") {
      const evidence = await client.query<{ id: string }>(
        `SELECT id FROM therapy_goal_evidence
         WHERE id = $1 AND goal_id = $2 AND clinic_id = $3
         FOR SHARE`,
        [parsed.data.evidenceId, goalId, req.user?.clinicId]
      );
      if (!evidence.rows[0]) return "invalid_evidence" as const;
    }

    await client.query(
      `UPDATE therapy_goals SET status = $1, updated_at = now() WHERE id = $2`,
      [parsed.data.status, goalId]
    );
    await writeAudit(req, "goal_status_updated", "goal", goalId,
      { status: parsed.data.status, rationale: parsed.data.status === "achieved" ? parsed.data.rationale : undefined,
        evidenceId: parsed.data.status === "achieved" ? parsed.data.evidenceId : undefined }, client);
    return "updated" as const;
  });

  if (updated === "missing") return res.status(404).json({ error: "Goal not found" });
  if (updated === "invalid_evidence") return res.status(400).json({ error: "Supporting evidence must belong to this goal." });
  return res.json({ id: goalId, status: parsed.data.status });
});

export default router;
