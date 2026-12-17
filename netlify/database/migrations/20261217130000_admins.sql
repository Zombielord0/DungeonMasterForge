-- Admins (2026-12-17). The permanent root admins are the emails in FORGE_OWNER_EMAILS (Netlify setting); they can't be
-- removed here. Anyone in this table is an extra admin, added or removed by an admin on the Administrative tab.
CREATE TABLE admins (
  email      text PRIMARY KEY,            -- lower-case
  added_by   text NOT NULL DEFAULT '',    -- the granting admin's email
  added_at   timestamptz NOT NULL DEFAULT now()
);
-- What admins did: granting and removing admins, opening someone's campaign or character, changing a request.
CREATE TABLE admin_audit (
  id          bigserial PRIMARY KEY,
  actor_id    text NOT NULL,
  actor_email text NOT NULL DEFAULT '',
  action      text NOT NULL,
  target      text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_audit_at ON admin_audit (created_at DESC);
