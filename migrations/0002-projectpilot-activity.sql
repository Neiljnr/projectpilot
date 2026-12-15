CREATE TABLE IF NOT EXISTS projectpilot_activity (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id text NOT NULL,
  event_type text NOT NULL CHECK (
    event_type IN (
      'ai_request', 'account_created', 'account_signed_in',
      'project_created', 'project_completed', 'project_reopened'
    )
  ),
  operation text,
  project_id text,
  chapter_number integer CHECK (chapter_number IS NULL OR chapter_number BETWEEN 1 AND 12),
  model text,
  input_tokens integer CHECK (input_tokens IS NULL OR input_tokens >= 0),
  output_tokens integer CHECK (output_tokens IS NULL OR output_tokens >= 0),
  estimated_cost_usd numeric(18, 9) CHECK (
    estimated_cost_usd IS NULL OR estimated_cost_usd >= 0
  ),
  key_source text CHECK (key_source IS NULL OR key_source IN ('platform_key', 'student_key')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projectpilot_activity_user_created_idx
  ON projectpilot_activity (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS projectpilot_activity_created_idx
  ON projectpilot_activity (created_at DESC);
