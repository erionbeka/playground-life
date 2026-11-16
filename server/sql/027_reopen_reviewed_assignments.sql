-- Reopen assignments where a rejected or correction-requested submission
-- was the only submission covering one or more assigned games. This repairs
-- assignments completed before review decisions were reflected in status.

UPDATE assignments AS a
SET status = CASE
  WHEN cardinality(a.game_ids) = 0 THEN 'pending'::assignment_status
  WHEN (
    SELECT count(DISTINCT gr.game_id)
    FROM game_results gr
    WHERE gr.assignment_id = a.id
      AND gr.game_id = ANY(a.game_ids)
      AND gr.review_status IN ('pending', 'accepted', 'legacy_unreviewed')
  ) >= cardinality(a.game_ids) THEN 'completed'::assignment_status
  WHEN EXISTS (
    SELECT 1
    FROM game_results gr
    WHERE gr.assignment_id = a.id
      AND gr.game_id = ANY(a.game_ids)
      AND gr.review_status IN ('pending', 'accepted', 'legacy_unreviewed')
  ) THEN 'in-progress'::assignment_status
  ELSE 'pending'::assignment_status
END,
updated_at = now()
WHERE EXISTS (
  SELECT 1
  FROM game_results gr
  WHERE gr.assignment_id = a.id
    AND gr.review_status IN ('rejected', 'correction_requested')
);
