import { Router } from "express";
import { z } from "zod";
import { writeAudit } from "../audit.ts";
import { query, withTransaction } from "../db.ts";
import { requireAuth, requireRole } from "../middleware.ts";
const router = Router();
const createSchema = z.object({
 assignmentId:z.string().uuid(), resultId:z.string().uuid(),
 category:z.enum(["imitation","visual_attention","repetitive_movement"]),
 offsetSeconds:z.number().int().nonnegative().max(86400),
 observation:z.string().trim().min(1).max(1000)
});
const reviewSchema=z.object({decision:z.enum(["confirmed","dismissed"])});
router.get("/",requireAuth,requireRole("admin","therapist"),async(req,res)=>{
 const id=String(req.query.resultId||"");
 if(!z.string().uuid().safeParse(id).success)return res.status(400).json({error:"A valid resultId is required"});
 const r=await query(`SELECT so.id,so.assignment_id AS "assignmentId",so.game_result_id AS "resultId",so.category,so.offset_seconds AS "offsetSeconds",so.observation,so.review_status AS "reviewStatus",so.created_by AS "createdBy",so.created_at AS "createdAt",so.reviewed_by AS "reviewedBy",so.reviewed_at AS "reviewedAt"
 FROM session_observations so JOIN assignments a ON a.id=so.assignment_id AND a.clinic_id=so.clinic_id JOIN game_results gr ON gr.id=so.game_result_id AND gr.assignment_id=a.id
 WHERE so.clinic_id=$1 AND so.game_result_id=$2 ORDER BY so.offset_seconds,so.created_at`,[req.user?.clinicId,id]);
 return res.json({observations:r.rows});
});
router.post("/",requireAuth,requireRole("admin","therapist"),async(req,res)=>{
 const p=createSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:"Invalid observation payload"});
 const id=await withTransaction(async client=>{
  const owned=await client.query(`SELECT gr.id FROM game_results gr JOIN assignments a ON a.id=gr.assignment_id WHERE gr.id=$1 AND a.id=$2 AND a.clinic_id=$3 FOR UPDATE OF a,gr`,[p.data.resultId,p.data.assignmentId,req.user?.clinicId]);
  if(!owned.rows[0])return null;
  const inserted=await client.query(`INSERT INTO session_observations(clinic_id,assignment_id,game_result_id,category,offset_seconds,observation,created_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,[req.user?.clinicId,p.data.assignmentId,p.data.resultId,p.data.category,p.data.offsetSeconds,p.data.observation,req.user?.id]);
  await writeAudit(req,"session_observation_created","result",p.data.resultId,{observationId:inserted.rows[0].id,category:p.data.category},client);
  return inserted.rows[0].id;
 });
 if(!id)return res.status(404).json({error:"Session result not found in this clinic"});
 return res.status(201).json({id});
});
router.patch("/:id/review",requireAuth,requireRole("admin","therapist"),async(req,res)=>{
 const p=reviewSchema.safeParse(req.body);if(!p.success)return res.status(400).json({error:"Invalid review decision"});
 const id=await withTransaction(async client=>{
  const r=await client.query(`UPDATE session_observations SET review_status=$3,reviewed_by=$4,reviewed_at=now() WHERE id=$1 AND clinic_id=$2 RETURNING id`,[req.params.id,req.user?.clinicId,p.data.decision,req.user?.id]);
  if(!r.rows[0])return null;
  await writeAudit(req,"session_observation_reviewed","result",r.rows[0].id,{decision:p.data.decision},client);return r.rows[0].id;
 });
 if(!id)return res.status(404).json({error:"Observation not found"});
 return res.json({id,reviewStatus:p.data.decision});
});
export default router;