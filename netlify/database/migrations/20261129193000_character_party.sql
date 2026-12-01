ALTER TABLE characters
  ADD COLUMN in_party boolean NOT NULL DEFAULT false,
  ADD COLUMN party_left_at timestamptz;

-- The old app shared every saved sheet. Return its id as a withdrawal to
-- the DM so automatic Tracker links can be hidden without deleting sheets.
UPDATE characters SET party_left_at = now();
