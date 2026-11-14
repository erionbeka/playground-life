import { Router, Request, Response } from "express";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { query } from "../db.ts";
import { requireAuth, requireRole } from "../middleware.ts";
import { writeAudit } from "../audit.ts";
import { config } from "../config.ts";

export const researchRoutes = Router();

researchRoutes.use(requireAuth);
researchRoutes.use(requireRole("admin"));

const researchExportSchema = z.object({
  clinicId: z.string().min(1).max(128),
  includeFreeText: z.boolean().optional().default(false),
  protocolFlag: z.string().max(100).optional(),
}).strict();

/**
 * The participant id of a record.
 *
 * This is an HMAC of the record id under a secret key, not a hash of a
 * public salt. The earlier version salted a plain SHA-256 with a string that
 * was part of the source code, which meant anyone holding a copy of a child
 * id could compute the matching participant id and undo the
 * de-identification. The key lives in the environment and never leaves the
 * server, so the export cannot be reversed by whoever receives it.
 */
function participantId(clinicId: string, id: string): string {
  const mac = createHmac("sha256", config.RESEARCH_KEY);
  mac.update(`${clinicId}:${id}`);
  return `participant_${mac.digest("hex").slice(0, 12)}`;
}

function ageInMonthsAt(birthDate?: string | null, referenceDate?: string | Date | null): number | null {
  if (!birthDate || !referenceDate) return null;
  const birth = new Date(`${birthDate.slice(0, 10)}T00:00:00.000Z`);
  const reference = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (!Number.isFinite(birth.getTime()) || !Number.isFinite(reference.getTime()) || reference < birth) return null;
  let months = (reference.getUTCFullYear() - birth.getUTCFullYear()) * 12
    + reference.getUTCMonth() - birth.getUTCMonth();
  if (reference.getUTCDate() < birth.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

/**
 * Remove known free-text fields without discarding structured trial values,
 * stimuli, option labels, timing, or counts. New metrics fields should be
 * classified explicitly before they are included in research exports.
 */
function redactFreeText(value: unknown): unknown {
  const freeTextKeys = new Set([
    "observations", "detail", "notes", "freetext", "free_text",
    "comment", "comments", "narrative", "description",
  ]);
  if (Array.isArray(value)) return value.map(redactFreeText);
  if (!value || typeof value !== "object") return value;

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !freeTextKeys.has(key.toLowerCase()))
      .map(([key, nested]) => [key, redactFreeText(nested)])
  );
}

function metricProvenance(metrics: unknown) {
  const record = asRecord(metrics);
  const trace = asRecord(record.trace);
  const traceProvenance = asRecord(trace.provenance);
  return {
    engine: traceProvenance.engine ?? record.engine ?? "N/A",
    contentVersion: traceProvenance.contentVersion ?? record.contentVersion ?? "N/A",
    schemaVersion: trace.schemaVersion ?? record.schemaVersion ?? "N/A",
  };
}

async function recordResearchExport(
  req: Request,
  clinicId: string,
  protocolFlag: string | undefined,
  includeFreeText: boolean,
  childCount: number,
  gameResultCount: number,
): Promise<string> {
  const inserted = await query<{ id: string }>(
    `INSERT INTO research_exports
       (clinic_id, requested_by, consent_filter_version, include_free_text, record_count, status, completed_at)
     VALUES ($1, $2, $3, $4, $5, 'completed', now())
     RETURNING id`,
    [
      clinicId,
      req.user!.id,
      protocolFlag ?? null,
      includeFreeText,
      childCount + gameResultCount,
    ],
  );
  const id = inserted.rows[0].id;
  await writeAudit(req, "research_exported", "research", id, {
    clinicId,
    includeFreeText,
    children: childCount,
    gameResults: gameResultCount,
  });
  return `export_${id}`;
}

const DATA_DICTIONARY = {
  version: "1.1.0",
  fields: {
    participantId: "De-identified participant identifier (HMAC-SHA256 under a server-held key)",
    assignmentId: "De-identified assignment identifier (HMAC-SHA256 under a server-held key)",
    submissionId: "De-identified result submission identifier (HMAC-SHA256 under a server-held key)",
    ageMonths: "Age in months at export time for the child profile",
    ageMonthsAtSession: "Age in months on the game-result completion date",
    completedAt: "ISO timestamp of session completion",
    gameId: "Catalog activity identifier",
    reviewStatus: "Therapist review status; this export includes accepted results only",
    submittedByRole: "Role that submitted the app record; not independent verification",
    reviewedByRole: "Staff role that accepted the app-submitted record",
    reviewedAt: "Timestamp of the accepted review decision",
    score: "Session score 0-100; descriptive app metric only",
    durationSeconds: "Session duration in seconds",
    interactions: "Number of user interactions",
    metrics: "Structured engine metrics; known free-text fields are omitted unless includeFreeText is true",
    skillScores: "Structured per-skill scores for the session",
    freeText: "Child notes, diagnosis and known free-text metric fields, present only when explicitly requested",
    engine: "Engine identifier from recorded trace provenance or metrics; N/A when not recorded",
    contentVersion: "Content pack version from recorded trace provenance or metrics; N/A when not recorded",
    schemaVersion: "Recorded trace or metrics schema version; N/A when not recorded",
  },
};

researchRoutes.post("/export", async (req: Request, res: Response) => {
  if (!config.RESEARCH_EXPORT_ENABLED) {
    return res.status(503).json({ error: "Research export is disabled until pilot approvals are complete" });
  }
  if (!req.body?.clinicId) {
    return res.status(400).json({ error: "clinicId is required" });
  }
  const parsed = researchExportSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid research export request" });
  }
  const { clinicId, includeFreeText, protocolFlag } = parsed.data;

  // Verify clinic access (admin can only access their own clinic unless super admin)
  const userClinicId = req.user?.clinicId;
  if (userClinicId !== clinicId) {
    return res.status(403).json({ error: "Access denied: clinic mismatch" });
  }

  // Get children with active research consent. Only the columns the export
  // documents are selected. Selecting the whole row would carry the child's
  // diagnosis, clinical notes and skill profile into an export that calls
  // itself de-identified.
  const childrenResult = await query<{ id: string; birth_date: string | null; notes: string | null; diagnosis: string | null }>(
    `SELECT c.id, c.birth_date, c.notes, c.diagnosis FROM children c
     WHERE c.clinic_id = $1 AND c.archived_at IS NULL
       AND c.research_consent = true
       AND c.research_consent_version IS NOT NULL
       AND c.research_consent_at IS NOT NULL`,
    [clinicId],
  );

  const childIds = childrenResult.rows.map((child) => child.id);
  const exportedAt = new Date().toISOString();

  if (childIds.length === 0) {
    const exportId = await recordResearchExport(
      req, clinicId, protocolFlag, includeFreeText, 0, 0,
    );
    return res.json({
      exportId,
      clinicId,
      exportedAt,
      protocolFlag,
      includeFreeText,
      dataDictionary: DATA_DICTIONARY,
      children: [],
      gameResults: [],
    });
  }

  // The child ids go to the database as an array parameter. They used to be
  // pasted into the SQL text, which is an injection waiting for a value that
  // is not a UUID.
  const resultsResult = await query<{
    assignment_id: string;
    child_id: string;
    submission_id: string;
    game_id: string;
    review_status: string;
    submitted_by_role: string | null;
    reviewer_role: string;
    reviewed_at: string;
    child_birth_date: string | null;
    completed_at: string;
    duration_seconds: number;
    score: number;
    interactions: number;
    metrics: unknown;
    skill_scores: unknown;
  }>(
    `SELECT gr.assignment_id, gr.child_id, gr.submission_id, gr.game_id,
            gr.review_status, gr.submitted_by_role,
            review.reviewer_role, review.reviewed_at,
            c.birth_date AS child_birth_date,
            gr.completed_at, gr.duration_seconds, gr.score, gr.interactions,
            gr.metrics, gr.skill_scores
     FROM game_results gr
     JOIN assignments a
       ON a.id = gr.assignment_id
      AND a.child_id = gr.child_id
     JOIN children c
       ON c.id = gr.child_id
      AND c.clinic_id = a.clinic_id
     JOIN LATERAL (
       SELECT grr.reviewer_role, grr.created_at AS reviewed_at
       FROM game_result_reviews grr
       WHERE grr.result_id = gr.id
         AND grr.decision = 'accepted'
       ORDER BY grr.created_at DESC
       LIMIT 1
     ) review ON true
     WHERE gr.child_id = ANY($2::uuid[])
       AND a.clinic_id = $1
       AND c.archived_at IS NULL
       AND c.research_consent = true
       AND c.research_consent_version IS NOT NULL
       AND c.research_consent_at IS NOT NULL
       AND gr.completed_at >= c.research_consent_at
       AND gr.review_status = 'accepted'
     ORDER BY gr.completed_at`,
    [clinicId, childIds],
  );

  const childrenProfiles = await query<{ id: string; birth_date: string | null; notes: string | null; diagnosis: string | null }>(
    `SELECT c.id, c.birth_date, c.notes, c.diagnosis FROM children c
     WHERE c.id = ANY($2::uuid[])
       AND c.clinic_id = $1
       AND c.archived_at IS NULL
       AND c.research_consent = true
       AND c.research_consent_version IS NOT NULL
       AND c.research_consent_at IS NOT NULL`,
    [clinicId, childIds],
  );

  const deidentifiedChildren = childrenProfiles.rows.map((child) => ({
    participantId: participantId(clinicId, child.id),
    ageMonths: ageInMonthsAt(child.birth_date, exportedAt),
    ...(includeFreeText ? { freeText: child.notes ?? null, diagnosis: child.diagnosis ?? null } : {}),
    provenance: {
      engine: "N/A",
      contentVersion: "N/A",
      schemaVersion: "1.0.0",
    },
  }));

  const deidentifiedResults = resultsResult.rows.map((result) => ({
    participantId: participantId(clinicId, result.child_id),
    assignmentId: `assignment_${participantId(clinicId, result.assignment_id).slice("participant_".length)}`,
    submissionId: `submission_${participantId(clinicId, result.submission_id).slice("participant_".length)}`,
    ageMonthsAtSession: ageInMonthsAt(result.child_birth_date, result.completed_at),
    gameId: result.game_id,
    reviewStatus: result.review_status,
    submittedByRole: result.submitted_by_role,
    reviewedByRole: result.reviewer_role,
    reviewedAt: result.reviewed_at,
    completedAt: result.completed_at,
    durationSeconds: result.duration_seconds,
    score: result.score,
    interactions: result.interactions,
    metrics: includeFreeText ? result.metrics : redactFreeText(result.metrics),
    skillScores: result.skill_scores,
    provenance: metricProvenance(result.metrics),
  }));

  // Every export, including an empty export, is logged and receives the
  // database record id as its stable export identifier.
  const exportId = await recordResearchExport(
    req,
    clinicId,
    protocolFlag,
    includeFreeText,
    deidentifiedChildren.length,
    deidentifiedResults.length,
  );

  return res.json({
    exportId,
    clinicId,
    exportedAt,
    protocolFlag,
    includeFreeText,
    dataDictionary: DATA_DICTIONARY,
    children: deidentifiedChildren,
    gameResults: deidentifiedResults,
  });
});

export default researchRoutes;
