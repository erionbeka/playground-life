-- Existing birth dates were generated from whole-year age inputs, so they cannot
-- be treated as verified dates of birth. New records and explicit DOB updates
-- are marked confirmed by the API; existing rows remain unconfirmed until staff
-- verify the date with the family or an authoritative record.

ALTER TABLE children
  ADD COLUMN IF NOT EXISTS birth_date_confirmed boolean NOT NULL DEFAULT false;
