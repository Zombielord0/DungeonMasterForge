-- Players the DM removed and blocked (2026-12-20): they can't rejoin with the code.
CREATE TABLE campaign_bans (
  campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id     text NOT NULL,
  banned_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, user_id)
);
