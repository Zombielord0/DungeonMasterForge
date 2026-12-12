-- Keep ownership and revision checks in the DB, image bytes in an isolated Blob store.
CREATE TABLE account_art (
  namespace text NOT NULL,
  owner_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('character','npc','monster')),
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 280),
  version integer NOT NULL CHECK (version > 0),
  object_key text,
  format text CHECK (format IN ('jpeg','webp')),
  PRIMARY KEY (namespace,owner_id,kind,subject),
  CHECK ((object_key IS NULL) = (format IS NULL))
);
