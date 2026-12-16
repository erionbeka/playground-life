-- Persistent login lockout applies uniformly to admins, therapists and family accounts.
-- Existing rows are initialized with zero failures and remain immediately usable.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS failed_login_attempts integer NOT NULL DEFAULT 0;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS locked_until timestamptz;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS mfa_last_used_step bigint;
