ALTER TABLE therapy_goal_evidence
  DROP CONSTRAINT IF EXISTS therapy_goal_evidence_evidence_type_check,
  ADD CONSTRAINT therapy_goal_evidence_evidence_type_check CHECK (
    evidence_type IN ('therapist_observation', 'caregiver_report', 'reviewed_activity', 'other')
  );

CREATE UNIQUE INDEX IF NOT EXISTS assignments_id_child_clinic_uq
  ON assignments(id, child_id, clinic_id);
CREATE UNIQUE INDEX IF NOT EXISTS game_results_id_child_assignment_uq
  ON game_results(id, child_id, assignment_id);

ALTER TABLE therapy_goal_evidence
  ADD COLUMN IF NOT EXISTS assignment_id uuid,
  ADD COLUMN IF NOT EXISTS game_result_id uuid;

ALTER TABLE therapy_goal_evidence
  DROP CONSTRAINT IF EXISTS therapy_goal_evidence_reviewed_result_pair,
  ADD CONSTRAINT therapy_goal_evidence_reviewed_result_pair CHECK (
    (evidence_type = 'reviewed_activity' AND assignment_id IS NOT NULL AND game_result_id IS NOT NULL)
    OR
    (evidence_type <> 'reviewed_activity' AND assignment_id IS NULL AND game_result_id IS NULL)
  );

ALTER TABLE therapy_goal_evidence
  DROP CONSTRAINT IF EXISTS therapy_goal_evidence_assignment_child_clinic_fk,
  DROP CONSTRAINT IF EXISTS therapy_goal_evidence_result_child_assignment_fk,
  ADD CONSTRAINT therapy_goal_evidence_assignment_child_clinic_fk
    FOREIGN KEY (assignment_id, child_id, clinic_id)
    REFERENCES assignments(id, child_id, clinic_id) ON DELETE NO ACTION DEFERRABLE INITIALLY DEFERRED,
  ADD CONSTRAINT therapy_goal_evidence_result_child_assignment_fk
    FOREIGN KEY (game_result_id, child_id, assignment_id)
    REFERENCES game_results(id, child_id, assignment_id) ON DELETE NO ACTION DEFERRABLE INITIALLY DEFERRED;

CREATE INDEX IF NOT EXISTS therapy_goal_evidence_game_result_idx
  ON therapy_goal_evidence(game_result_id) WHERE game_result_id IS NOT NULL;
