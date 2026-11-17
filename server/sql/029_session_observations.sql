CREATE TABLE IF NOT EXISTS session_observations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
 assignment_id uuid NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
 game_result_id uuid NOT NULL REFERENCES game_results(id) ON DELETE CASCADE,
 category text NOT NULL CHECK(category IN ('imitation','visual_attention','repetitive_movement')),
 offset_seconds integer NOT NULL CHECK(offset_seconds>=0),
 observation text NOT NULL CHECK(length(trim(observation)) BETWEEN 1 AND 1000),
 review_status text NOT NULL DEFAULT 'pending' CHECK(review_status IN ('pending','confirmed','dismissed')),
 created_by uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 reviewed_by uuid REFERENCES users(id),
 reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS session_observations_result_idx ON session_observations(clinic_id,game_result_id,offset_seconds);