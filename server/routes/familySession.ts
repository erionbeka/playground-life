import { Router } from "express";
import { query } from "../db.ts";
import { requireAuth, requireRole } from "../middleware.ts";

const router = Router();

router.get("/session", requireAuth, requireRole("parent"), async (req, res) => {
  const children = await query(
    `SELECT children.id, children.first_name, children.display_name, children.avatar, children.birth_date, children.birth_date_confirmed,
            children.notes, children.personalization_profile, children.skill_profile, children.progression_settings
     FROM children
     JOIN family_child_links links
       ON links.child_id = children.id
      AND links.clinic_id = children.clinic_id
      AND links.user_id = $2
     WHERE children.clinic_id = $1
       AND children.archived_at IS NULL
     ORDER BY children.created_at DESC`,
    [req.user?.clinicId, req.user?.id]
  );

  const assignments = await query(
    `SELECT assignments.*, COALESCE((
        SELECT json_agg(json_build_object(
          'gameId', gr.game_id,
          'reviewStatus', gr.review_status,
          'completedAt', gr.completed_at,
          'durationSeconds', gr.duration_seconds,
          'score', gr.score,
          'interactions', gr.interactions,
          'skillScores', gr.skill_scores
        ) ORDER BY gr.completed_at)
        FROM game_results gr WHERE gr.assignment_id = assignments.id
      ), '[]'::json) AS results
     FROM assignments
     JOIN children
       ON children.id = assignments.child_id
      AND children.clinic_id = assignments.clinic_id
     JOIN family_child_links links
       ON links.child_id = assignments.child_id
      AND links.clinic_id = assignments.clinic_id
      AND links.user_id = $2
     WHERE assignments.clinic_id = $1
       AND children.archived_at IS NULL
       AND (
         assignments.assigned_family_user_id IS NULL
         OR assignments.assigned_family_user_id = $2
       )
       AND assignments.therapist_approval IN ('approved', 'adjusted')
     ORDER BY assignments.due_date ASC, assignments.created_at DESC`,
    [req.user?.clinicId, req.user?.id]
  );

  return res.json({ children: children.rows, assignments: assignments.rows });
});

export default router;
