-- Persist explicit permission for clinic administrators who may manage
-- other administrator accounts. Ordinary admins default to no delegation
-- privilege; the permission must be granted deliberately by an authorized
-- administrator through the audited management endpoint.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS can_manage_admins boolean NOT NULL DEFAULT false;
