CREATE TABLE IF NOT EXISTS projectpilot_waitlist (
  user_id text PRIMARY KEY,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz
);

CREATE INDEX IF NOT EXISTS projectpilot_waitlist_status_requested_idx
  ON projectpilot_waitlist (status, requested_at DESC);

INSERT INTO projectpilot_waitlist (user_id, status)
SELECT u.id::text, 'pending'
FROM neon_auth."user" u
WHERE NOT EXISTS (
  SELECT 1 FROM projectpilot_admins a WHERE a.user_id = u.id::text
)
ON CONFLICT (user_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS projectpilot_page_views (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  visitor_hash text NOT NULL,
  page_path text NOT NULL DEFAULT '/',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projectpilot_page_views_created_idx
  ON projectpilot_page_views (created_at DESC);
CREATE INDEX IF NOT EXISTS projectpilot_page_views_visitor_created_idx
  ON projectpilot_page_views (visitor_hash, created_at DESC);
