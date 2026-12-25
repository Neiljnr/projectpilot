CREATE TABLE IF NOT EXISTS public.projectpilot_page_views (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  visitor_hash text NOT NULL CHECK (length(visitor_hash) = 64),
  page_path text NOT NULL CHECK (length(page_path) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projectpilot_page_views_created_idx
  ON public.projectpilot_page_views (created_at);
