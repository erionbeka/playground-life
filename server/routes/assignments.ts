import { Router } from "express";
import { z } from "zod";
import { writeAudit } from "../audit.ts";
import { query, withTransaction } from "../db.ts";
import { isEligibleAssignmentGame } from "../gameEligibility.ts";
import { requireAuth, requireRole } from "../middleware.ts";

const router = Router();

const RESULTS_SUBQUERY = `COALESCE((
    SELECT json_agg(json_build_object(
      'id', gr.id,
      'submissionId', gr.submission_id,
      'reviewStatus', gr.review_status,
      'submittedBy', gr.submitted_by,
      'submittedByRole', gr.submitted_by_role,
      'gameId', gr.game_id,
      'completedAt', gr.completed_at,
      'durationSeconds', gr.duration_seconds,
      'score', gr.score,
      'interactions', gr.interactions,
      'skillScores', gr.skill_scores,
      'metrics', gr.metrics
    ) ORDER BY gr.completed_at)
    FROM game_results gr WHERE gr.assignment_id = assignments.id
  ), '[]'::json)`;

function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const gameIdsSchema = z.array(z.string().min(1).max(128)).min(1).refine(
  (gameIds) => new Set(gameIds).size === gameIds.length,
  "Game IDs must be unique"
);

const assignmentSchema = z.object({
  childId: z.string().uuid(),
  assignedFamilyUserId: z.string().uuid().optional(),
  type: z.enum(["homework", "classwork"]),
  gameIds: gameIdsSchema,
  difficulty: z.enum(["easy", "medium", "hard"]),
  mode: z.enum(["single", "shared", "multiplayer"]),
  notes: z.string().default(""),
  dueDate: z.string().refine(isValidCalendarDate, "Due date must be a valid YYYY-MM-DD calendar date"),
  skillFocus: z.array(z.string()).default([]),
  supportLevel: z.enum(["high", "moderate", "light"]).optional(),
  systemSuggestedDifficulty: z.enum(["easy", "medium", "hard"]).optional(),
  monthlyPlan: z.record(z.string(), z.unknown()).optional(),
});

const approvalSchema = z.object({
  approval: z.enum(["approved", "adjusted"]),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
});

const resultReviewSchema = z.object({
  decision: z.enum(["accepted", "rejected", "correction_requested"]),
  rationale: z.string().max(2_000).optional().default(""),
}).refine(
  (value) => value.decision === "accepted" || value.rationale.trim().length > 0
);

const resultSchema = z.object({
  submissionId: z.string().uuid(),
  gameId: z.string().min(1).max(128),
  durationSeconds: z.number().int().nonnegative(),
  score: z.number().int().min(0).max(100),
  interactions: z.number().int().nonnegative(),
  metrics: z.record(z.string(), z.unknown()).default({}).refine(
    (metrics) => JSON.stringify(metrics).length <= 64_000
  ),
});

router.get("/", requireAuth, requireRole("admin", "therapist", "parent"), async (req, res) => {
  if (req.user?.role === "parent") {
    const result = await query(
      `SELECT assignments.*, ${RESULTS_SUBQUERY} AS results
       FROM assignments
       INNER JOIN children
         ON children.id = assignments.child_id
        AND children.clinic_id = assignments.clinic_id
       INNER JOIN family_child_links
         ON family_child_links.child_id = assignments.child_id
        AND family_child_links.clinic_id = assignments.clinic_id
       WHERE assignments.clinic_id = $1
         AND children.archived_at IS NULL
         AND family_child_links.user_id = $2
         AND (assignments.assigned_family_user_id IS NULL OR assignments.assigned_family_user_id = $2)
         AND assignments.therapist_approval IN ('approved', 'adjusted')
       ORDER BY assignments.created_at DESC`,
      [req.user.clinicId, req.user.id]
    );
    return res.json({ assignments: result.rows });
  }

  const result = await query(
    `SELECT *, ${RESULTS_SUBQUERY} AS results FROM assignments WHERE clinic_id = $1 ORDER BY created_at DESC`,
    [req.user?.clinicId]
  );
  return res.json({ assignments: result.rows });
});

router.post("/", requireAuth, requireRole("admin", "therapist"), async (req, res) => {
  const parsed = assignmentSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid assignment payload" });

  const created = await withTransaction(async (client) => {
    const child = await client.query<{ id: string }>(
      `SELECT id FROM children
       WHERE id = $1 AND clinic_id = $2 AND archived_at IS NULL
       FOR UPDATE`,
      [parsed.data.childId, req.user?.clinicId]
    );
    if (!child.rows[0]) return { kind: "not-found" as const };

    for (const gameId of parsed.data.gameIds) {
      const eligible = await isEligibleAssignmentGame(gameId, req.user!.clinicId, client);
      if (!eligible) return { kind: "ineligible" as const, gameId };
    }

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO assignments (
        clinic_id, child_id, assigned_family_user_id, type, game_ids, difficulty, mode, notes, due_date,
        skill_focus, support_level, system_suggested_difficulty, therapist_approval, monthly_plan, created_by
      )
      SELECT $1, children.id, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'pending', $13, $14
      FROM children
      WHERE children.id = $2 AND children.clinic_id = $1
        AND children.archived_at IS NULL
        AND (
          $3::uuid IS NULL
          OR EXISTS (
            SELECT 1
            FROM family_child_links
            WHERE family_child_links.child_id = children.id
              AND family_child_links.user_id = $3
              AND family_child_links.clinic_id = $1
          )
        )
      RETURNING id`,
      [
        req.user?.clinicId,
        parsed.data.childId,
        parsed.data.assignedFamilyUserId ?? null,
        parsed.data.type,
        parsed.data.gameIds,
        parsed.data.difficulty,
        parsed.data.mode,
        parsed.data.notes,
        parsed.data.dueDate,
        parsed.data.skillFocus,
        parsed.data.supportLevel ?? null,
        parsed.data.systemSuggestedDifficulty ?? null,
        parsed.data.monthlyPlan ? JSON.stringify(parsed.data.monthlyPlan) : null,
        req.user?.id,
      ]
    );

    if (!inserted.rows[0]) return { kind: "not-found" as const };

    const assignmentId = inserted.rows[0].id;
    await writeAudit(
      req,
      "assignment_created",
      "assignment",
      assignmentId,
      { childId: parsed.data.childId, type: parsed.data.type },
      client
    );
    return { kind: "created" as const, id: assignmentId };
  });

  if (created.kind === "ineligible") {
    return res.status(400).json({ error: "Game is not eligible for assignment", gameId: created.gameId });
  }
  if (created.kind === "not-found") {
    return res.status(404).json({ error: "Child or assigned family member not found" });
  }
  return res.status(201).json({ id: created.id });
});

const assignmentBatchSchema = z.object({
  assignments: z.array(assignmentSchema).min(1).max(4),
});

router.post("/batch", requireAuth, requireRole("admin", "therapist"), async (req, res) => {
  const parsed = assignmentBatchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid assignment batch payload" });

  const created = await withTransaction(async (client) => {
    const childIds = [...new Set(parsed.data.assignments.map((assignment) => assignment.childId))].sort();
    const children = await client.query<{ id: string }>(
      `SELECT id FROM children
       WHERE id = ANY($1::uuid[]) AND clinic_id = $2 AND archived_at IS NULL
       ORDER BY id FOR UPDATE`,
      [childIds, req.user?.clinicId]
    );
    if (children.rows.length !== childIds.length) return { kind: "not-found" as const };

    const gameIds = new Set(parsed.data.assignments.flatMap((assignment) => assignment.gameIds));
    for (const gameId of gameIds) {
      const eligible = await isEligibleAssignmentGame(gameId, req.user!.clinicId, client);
      if (!eligible) return { kind: "ineligible" as const, gameId };
    }

    for (const assignment of parsed.data.assignments) {
      if (!assignment.assignedFamilyUserId) continue;
      const link = await client.query(
        `SELECT 1 FROM family_child_links
         WHERE child_id = $1 AND user_id = $2 AND clinic_id = $3`,
        [assignment.childId, assignment.assignedFamilyUserId, req.user?.clinicId]
      );
      if (link.rowCount === 0) return { kind: "not-found" as const };
    }

    const ids: string[] = [];
    for (const assignment of parsed.data.assignments) {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO assignments (
          clinic_id, child_id, assigned_family_user_id, type, game_ids, difficulty, mode, notes, due_date,
          skill_focus, support_level, system_suggested_difficulty, therapist_approval, monthly_plan, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'pending', $13, $14)
        RETURNING id`,
        [
          req.user?.clinicId,
          assignment.childId,
          assignment.assignedFamilyUserId ?? null,
          assignment.type,
          assignment.gameIds,
          assignment.difficulty,
          assignment.mode,
          assignment.notes,
          assignment.dueDate,
          assignment.skillFocus,
          assignment.supportLevel ?? null,
          assignment.systemSuggestedDifficulty ?? null,
          assignment.monthlyPlan ? JSON.stringify(assignment.monthlyPlan) : null,
          req.user?.id,
        ]
      );
      const id = inserted.rows[0].id;
      ids.push(id);
      await writeAudit(req, "assignment_created", "assignment", id, {
        childId: assignment.childId,
        type: assignment.type,
        batch: true,
      }, client);
    }
    return { kind: "created" as const, ids };
  });

  if (created.kind === "ineligible") {
    return res.status(400).json({ error: "Game is not eligible for assignment", gameId: created.gameId });
  }
  if (created.kind === "not-found") {
    return res.status(404).json({ error: "Child or assigned family member not found" });
  }
  return res.status(201).json({ ids: created.ids });
});

router.post("/:id/approval", requireAuth, requireRole("therapist", "admin"), async (req, res) => {
  const parsed = approvalSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid approval payload" });
  const assignmentId = String(req.params.id);

  const updated = await withTransaction(async (client) => {
    const locked = await client.query<{ id: string }>(
      `SELECT assignments.id
       FROM assignments
       JOIN children
         ON children.id = assignments.child_id
        AND children.clinic_id = assignments.clinic_id
       WHERE assignments.id = $1
         AND assignments.clinic_id = $2
         AND children.archived_at IS NULL
       FOR UPDATE OF assignments, children`,
      [assignmentId, req.user?.clinicId]
    );
    if (!locked.rows[0]) return false;

    const result = await client.query<{ id: string }>(
      `UPDATE assignments
       SET therapist_approval = $1, difficulty = coalesce($2, difficulty),
           approved_at = now(), approved_by = $3, updated_at = now()
       WHERE id = $4 AND clinic_id = $5
       RETURNING id`,
      [parsed.data.approval, parsed.data.difficulty ?? null, req.user?.id, assignmentId, req.user?.clinicId]
    );
    if (!result.rows[0]) return false;

    await writeAudit(req, "assignment_approved", "assignment", assignmentId, parsed.data, client);
    return true;
  });

  if (!updated) return res.status(404).json({ error: "Assignment not found" });
  return res.json({ id: assignmentId, approval: parsed.data.approval });
});

router.post("/:id/results", requireAuth, requireRole("parent", "therapist", "admin"), async (req, res) => {
  const parsed = resultSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid result payload" });

  const assignmentId = String(req.params.id);
  const user = req.user;
  if (!user) return res.status(401).json({ error: "Authentication required" });

  const outcome = await withTransaction(async (client) => {
    const assignment = user.role === "parent"
      ? await client.query<{
          id: string;
          child_id: string;
          game_ids: string[];
          therapist_approval: string;
          child_archived: boolean;
        }>(
          `SELECT assignments.id, assignments.child_id, assignments.game_ids,
                  assignments.therapist_approval,
                  children.archived_at IS NOT NULL AS child_archived
           FROM assignments
           INNER JOIN children
             ON children.id = assignments.child_id
            AND children.clinic_id = assignments.clinic_id
           INNER JOIN family_child_links
             ON family_child_links.child_id = assignments.child_id
            AND family_child_links.clinic_id = assignments.clinic_id
           WHERE assignments.id = $1
             AND assignments.clinic_id = $2
             AND family_child_links.user_id = $3
             AND (assignments.assigned_family_user_id IS NULL
                  OR assignments.assigned_family_user_id = $3)
           FOR UPDATE OF assignments, children`,
          [assignmentId, user.clinicId, user.id]
        )
      : await client.query<{
          id: string;
          child_id: string;
          game_ids: string[];
          therapist_approval: string;
          child_archived: boolean;
        }>(
          `SELECT assignments.id, assignments.child_id, assignments.game_ids,
                  assignments.therapist_approval,
                  children.archived_at IS NOT NULL AS child_archived
           FROM assignments
           INNER JOIN children
             ON children.id = assignments.child_id
            AND children.clinic_id = assignments.clinic_id
           WHERE assignments.id = $1 AND assignments.clinic_id = $2
           FOR UPDATE OF assignments, children`,
          [assignmentId, user.clinicId]
        );

    const assignmentRow = assignment.rows[0];
    if (!assignmentRow) {
      return { status: 404, body: { error: "Assignment not found" } };
    }

    const metricsJson = JSON.stringify(parsed.data.metrics);

    // Check for an existing submission before applying current assignment
    // rules, so a previously accepted offline submission remains retryable.
    const findExistingSubmission = async () => {
      const existing = await client.query<{
        id: string;
        assignment_id: string;
        child_id: string;
        game_id: string;
        duration_seconds: number;
        score: number;
        interactions: number;
        same_metrics: boolean;
        submitted_by: string | null;
        submitted_by_role: string | null;
        review_status: string;
      }>(
        `SELECT id, assignment_id, child_id, game_id,
                duration_seconds, score, interactions,
                metrics = $2::jsonb AS same_metrics,
                submitted_by, submitted_by_role, review_status
         FROM game_results
         WHERE submission_id = $1
         FOR UPDATE`,
        [parsed.data.submissionId, metricsJson]
      );

      const previous = existing.rows[0];
      if (!previous) return null;

      const sameSubmission =
        previous.assignment_id === assignmentId
        && previous.child_id === assignmentRow.child_id
        && previous.game_id === parsed.data.gameId
        && previous.duration_seconds === parsed.data.durationSeconds
        && previous.score === parsed.data.score
        && previous.interactions === parsed.data.interactions
        && previous.same_metrics
        && previous.submitted_by === user.id
        && previous.submitted_by_role === user.role;

      if (!sameSubmission) {
        return {
          status: 409,
          body: { error: "Submission ID has already been used for different result data" },
        };
      }

      return {
        status: 200,
        body: {
          assignmentId,
          gameId: parsed.data.gameId,
          resultId: previous.id,
          submissionId: parsed.data.submissionId,
          reviewStatus: previous.review_status,
          replayed: true,
        },
      };
    };

    const replay = await findExistingSubmission();
    if (replay) return replay;

    // A previously accepted offline result may be replayed, but no new
    // result may be recorded after the child has been archived.
    if (assignmentRow.child_archived) {
      return { status: 409, body: { error: "Archived child cannot receive new results" } };
    }

    // Current approval and game rules apply only to new submissions.
    if (!["approved", "adjusted"].includes(assignmentRow.therapist_approval)) {
      return { status: 409, body: { error: "Assignment must be approved before results can be submitted" } };
    }

    if (!assignmentRow.game_ids.includes(parsed.data.gameId)) {
      return { status: 400, body: { error: "Game is not part of this assignment" } };
    }

    const eligible = await isEligibleAssignmentGame(
      parsed.data.gameId,
      user.clinicId,
      client
    );

    if (!eligible) {
      return { status: 400, body: { error: "Game is not eligible for assignment results" } };
    }

    const inserted = await client.query<{
      id: string;
      review_status: string;
    }>(
      `INSERT INTO game_results (
         assignment_id, child_id, game_id, submission_id,
         submitted_by, submitted_by_role,
         duration_seconds, score, interactions, metrics, skill_scores
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, '{}'::jsonb)
       ON CONFLICT (submission_id) DO NOTHING
       RETURNING id, review_status`,
      [
        assignmentId,
        assignmentRow.child_id,
        parsed.data.gameId,
        parsed.data.submissionId,
        user.id,
        user.role,
        parsed.data.durationSeconds,
        parsed.data.score,
        parsed.data.interactions,
        metricsJson,
      ]
    );

    if (!inserted.rows[0]) {
      // A concurrent request may have inserted the same submission after
      // our first lookup. Re-check it using the same comparison rules.
      const concurrentReplay = await findExistingSubmission();
      if (concurrentReplay) return concurrentReplay;

      return {
        status: 409,
        body: { error: "Submission ID has already been used for different result data" },
      };
    }

    const resultId = inserted.rows[0].id;

    await client.query(
      `UPDATE assignments
       SET status = CASE
         WHEN (
           SELECT count(DISTINCT gr.game_id)
           FROM game_results gr
           WHERE gr.assignment_id = assignments.id
             AND gr.game_id = ANY(assignments.game_ids)
             AND gr.review_status IN ('pending', 'accepted', 'legacy_unreviewed')
         ) >= cardinality(assignments.game_ids)
         THEN 'completed'::assignment_status
         ELSE 'in-progress'::assignment_status
       END,
       updated_at = now()
       WHERE id = $1`,
      [assignmentId]
    );

    await writeAudit(
      req,
      "game_result_recorded",
      "result",
      resultId,
      {
        assignmentId,
        gameId: parsed.data.gameId,
        submissionId: parsed.data.submissionId,
        score: parsed.data.score,
        reviewStatus: "pending",
      },
      client
    );

    return {
      status: 201,
      body: {
        assignmentId,
        gameId: parsed.data.gameId,
        resultId,
        submissionId: parsed.data.submissionId,
        reviewStatus: inserted.rows[0].review_status,
        replayed: false,
      },
    };
  });

  return res.status(outcome.status).json(outcome.body);
});

router.post("/:id/results/:resultId/review", requireAuth, requireRole("admin", "therapist"), async (req, res) => {
  const parsed = resultReviewSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid result review payload" });

  const assignmentId = String(req.params.id);
  const resultId = String(req.params.resultId);
  const user = req.user;
  if (!user) return res.status(401).json({ error: "Authentication required" });

  const outcome = await withTransaction(async (client) => {
    const locked = await client.query<{ id: string; review_status: string; game_ids: string[] }>(
      `SELECT gr.id, gr.review_status, assignments.game_ids
       FROM game_results gr
       INNER JOIN assignments
         ON assignments.id = gr.assignment_id
        AND assignments.child_id = gr.child_id
       INNER JOIN children
         ON children.id = gr.child_id
        AND children.clinic_id = assignments.clinic_id
       WHERE gr.id = $1
         AND gr.assignment_id = $2
         AND assignments.clinic_id = $3
       FOR UPDATE OF gr, assignments`,
      [resultId, assignmentId, user.clinicId]
    );

    const result = locked.rows[0];
    if (!result) return { status: 404, body: { error: "Game result not found" } };

    // A client may retry after a slow/lost response or a rapid repeated click.
    // Treat the same final decision as successful without appending duplicate history.
    if (
      result.review_status === parsed.data.decision &&
      (parsed.data.decision === "accepted" || parsed.data.decision === "rejected")
    ) {
      return {
        status: 200,
        body: { assignmentId, resultId, reviewStatus: parsed.data.decision, replayed: true },
      };
    }

    if (!["pending", "legacy_unreviewed", "correction_requested"].includes(result.review_status)) {
      return { status: 409, body: { error: "This game result has already received a final review decision" } };
    }

    await client.query(
      `INSERT INTO game_result_reviews (
         result_id, reviewer_user_id, reviewer_role, decision, rationale
       )
       VALUES ($1, $2, $3, $4, $5)`,
      [resultId, user.id, user.role, parsed.data.decision, parsed.data.rationale.trim()]
    );

    await client.query(
      `UPDATE game_results
       SET review_status = $1
       WHERE id = $2 AND assignment_id = $3`,
      [parsed.data.decision, resultId, assignmentId]
    );

    // Reopen the assignment when a rejected/correction-requested result was
    // its only submission for a game. Pending, accepted and legacy results
    // still count as submitted while awaiting or retaining review.
    await client.query(
      `UPDATE assignments
       SET status = CASE
         WHEN cardinality(game_ids) = 0 THEN 'pending'::assignment_status
         WHEN (
           SELECT count(DISTINCT gr.game_id)
           FROM game_results gr
           WHERE gr.assignment_id = assignments.id
             AND gr.game_id = ANY(assignments.game_ids)
             AND gr.review_status IN ('pending', 'accepted', 'legacy_unreviewed')
         ) >= cardinality(game_ids) THEN 'completed'::assignment_status
         WHEN EXISTS (
           SELECT 1 FROM game_results gr
           WHERE gr.assignment_id = assignments.id
             AND gr.game_id = ANY(assignments.game_ids)
             AND gr.review_status IN ('pending', 'accepted', 'legacy_unreviewed')
         ) THEN 'in-progress'::assignment_status
         ELSE 'pending'::assignment_status
       END,
       updated_at = now()
       WHERE id = $1 AND clinic_id = $2`,
      [assignmentId, user.clinicId]
    );

    await writeAudit(
      req,
      "game_result_reviewed",
      "result",
      resultId,
      { assignmentId, decision: parsed.data.decision },
      client
    );

    return {
      status: 200,
      body: { assignmentId, resultId, reviewStatus: parsed.data.decision },
    };
  });

  return res.status(outcome.status).json(outcome.body);
});

router.delete("/:id/games/:gameId", requireAuth, requireRole("admin", "therapist"), async (req, res) => {
  const assignmentId = String(req.params.id);
  const gameId = String(req.params.gameId);

  const outcome = await withTransaction(async (client) => {
    const assignment = await client.query<{ id: string; game_ids: string[] }>(
      `SELECT assignments.id, assignments.game_ids
       FROM assignments
       INNER JOIN children
         ON children.id = assignments.child_id
        AND children.clinic_id = assignments.clinic_id
        AND children.archived_at IS NULL
       WHERE assignments.id = $1 AND assignments.clinic_id = $2
       FOR UPDATE OF assignments, children`,
      [assignmentId, req.user?.clinicId]
    );

    const row = assignment.rows[0];
    if (!row || !row.game_ids.includes(gameId)) {
      return { status: 404, body: { error: "Assignment or game not found" } };
    }

    const existingResults = await client.query<{ id: string }>(
      `SELECT id
       FROM game_results
       WHERE assignment_id = $1 AND game_id = $2
       LIMIT 1`,
      [assignmentId, gameId]
    );

    if (existingResults.rows.length > 0) {
      return {
        status: 409,
        body: { error: "A game with submitted results cannot be removed from this assignment" },
      };
    }

    const updated = await client.query<{ game_ids: string[] }>(
      `UPDATE assignments
       SET game_ids = array_remove(game_ids, $1),
           status = CASE
             WHEN cardinality(array_remove(game_ids, $1)) = 0
               THEN 'pending'::assignment_status
             WHEN (
               SELECT count(DISTINCT gr.game_id)
               FROM game_results gr
               WHERE gr.assignment_id = assignments.id
                 AND gr.game_id = ANY(array_remove(assignments.game_ids, $1))
             ) >= cardinality(array_remove(game_ids, $1))
               THEN 'completed'::assignment_status
             ELSE 'in-progress'::assignment_status
           END,
           updated_at = now()
       WHERE id = $2 AND clinic_id = $3
       RETURNING game_ids`,
      [gameId, assignmentId, req.user?.clinicId]
    );

    if (!updated.rows[0]) {
      return { status: 404, body: { error: "Assignment or game not found" } };
    }

    await writeAudit(
      req,
      "assignment_game_removed",
      "assignment",
      assignmentId,
      { gameId },
      client
    );

    return {
      status: 200,
      body: { id: assignmentId, gameIds: updated.rows[0].game_ids },
    };
  });

  return res.status(outcome.status).json(outcome.body);
});

export default router;
