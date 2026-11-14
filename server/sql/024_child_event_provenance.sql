-- Preserve who recorded a child event and the activity context it belongs to.
-- Existing rows remain valid; provenance is nullable for historical events.

ALTER TABLE child_events
  ADD COLUMN IF NOT EXISTS actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS actor_role text,
  ADD COLUMN IF NOT EXISTS assignment_id uuid REFERENCES assignments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS game_id text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'child_events_actor_role_check'
      AND conrelid = 'child_events'::regclass
  ) THEN
    ALTER TABLE child_events
      ADD CONSTRAINT child_events_actor_role_check
      CHECK (actor_role IS NULL OR actor_role IN ('admin', 'therapist', 'parent', 'superadmin'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS child_events_assignment_idx
  ON child_events(assignment_id, recorded_at DESC)
  WHERE assignment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS child_events_actor_idx
  ON child_events(actor_user_id, recorded_at DESC)
  WHERE actor_user_id IS NOT NULL;
