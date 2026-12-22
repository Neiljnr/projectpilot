CREATE TABLE IF NOT EXISTS projectpilot_feedback (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  reporter_hash text NOT NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  details jsonb NOT NULL,
  screenshot text,
  resolved boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS feedback_limit_idx ON projectpilot_feedback (reporter_hash, created_at);

CREATE TABLE IF NOT EXISTS projectpilot_checklist (
  user_id text PRIMARY KEY,
  tasks jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projectpilot_request_stats (
  bucket timestamptz NOT NULL,
  feature text NOT NULL,
  status integer NOT NULL,
  requests bigint NOT NULL,
  total_ms bigint NOT NULL,
  max_ms integer NOT NULL,
  PRIMARY KEY (bucket, feature, status)
);
