-- No sender or outgoing mail is enabled by this migration.
CREATE TABLE approval_preferences (
  user_id text PRIMARY KEY,
  email_mode text NOT NULL DEFAULT 'off' CHECK (email_mode IN ('off','immediate','daily')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
