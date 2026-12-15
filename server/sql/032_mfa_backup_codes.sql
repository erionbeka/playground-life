-- Backup-code hashes are stored as a JSONB array and removed atomically on use.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS mfa_backup_codes jsonb NOT NULL DEFAULT '[]'::jsonb;
