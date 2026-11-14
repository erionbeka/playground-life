ALTER TABLE therapy_goals
  ADD COLUMN IF NOT EXISTS operational_definition text,
  ADD COLUMN IF NOT EXISTS measurement_method text,
  ADD COLUMN IF NOT EXISTS baseline_description text,
  ADD COLUMN IF NOT EXISTS success_criteria text;

CREATE UNIQUE INDEX IF NOT EXISTS therapy_goals_id_child_id_uq
  ON therapy_goals(id, child_id);
CREATE UNIQUE INDEX IF NOT EXISTS children_id_clinic_id_uq
  ON children(id, clinic_id);

CREATE TABLE IF NOT EXISTS therapy_goal_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL REFERENCES therapy_goals(id) ON DELETE CASCADE,
  child_id uuid NOT NULL,
  clinic_id uuid NOT NULL,
  evidence_type text NOT NULL CHECK (
    evidence_type IN ('therapist_observation', 'caregiver_report', 'reviewed_activity', 'other')
  ),
  observed_at timestamptz NOT NULL,
  setting text NOT NULL,
  measure text NOT NULL,
  summary text NOT NULL,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_role user_role,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT therapy_goal_evidence_setting_length CHECK (char_length(setting) BETWEEN 1 AND 160),
  CONSTRAINT therapy_goal_evidence_measure_length CHECK (char_length(measure) BETWEEN 1 AND 240),
  CONSTRAINT therapy_goal_evidence_summary_length CHECK (char_length(summary) BETWEEN 1 AND 2000),
  CONSTRAINT therapy_goal_evidence_goal_child_fk
    FOREIGN KEY (goal_id, child_id) REFERENCES therapy_goals(id, child_id) ON DELETE CASCADE,
  CONSTRAINT therapy_goal_evidence_child_clinic_fk
    FOREIGN KEY (child_id, clinic_id) REFERENCES children(id, clinic_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS therapy_goal_evidence_goal_observed_idx
  ON therapy_goal_evidence(goal_id, observed_at DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS therapy_goal_evidence_child_clinic_idx
  ON therapy_goal_evidence(child_id, clinic_id, observed_at DESC);
