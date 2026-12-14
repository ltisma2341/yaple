CREATE TABLE public.daily_progress (
  user_id uuid NOT NULL,
  puzzle_id text NOT NULL,
  guesses text[] NOT NULL DEFAULT '{}',
  guess_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, puzzle_id)
);
GRANT ALL ON public.daily_progress TO service_role;
ALTER TABLE public.daily_progress ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.daily_progress IS 'Daily Word guesses in progress for signed-in players. Server-only: no policies on purpose.';