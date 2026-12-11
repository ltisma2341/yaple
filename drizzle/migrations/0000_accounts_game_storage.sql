CREATE TABLE public.user_plans (
  user_id uuid PRIMARY KEY,
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'premium')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.user_plans TO authenticated;
GRANT ALL ON public.user_plans TO service_role;
ALTER TABLE public.user_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read their own plan" ON public.user_plans
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.speed_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('daily', 'regular')),
  puzzle_id text NOT NULL,
  puzzle_number integer NOT NULL,
  word text NOT NULL,
  guesses text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'playing' CHECK (status IN ('playing', 'won', 'lost')),
  started_at timestamptz NOT NULL DEFAULT now(),
  elapsed_ms integer,
  points integer NOT NULL DEFAULT 0,
  completed_at timestamptz
);
CREATE UNIQUE INDEX speed_runs_one_daily_per_day ON public.speed_runs (user_id, puzzle_id) WHERE kind = 'daily';
CREATE UNIQUE INDEX speed_runs_one_open_regular ON public.speed_runs (user_id) WHERE kind = 'regular' AND status = 'playing';
CREATE INDEX speed_runs_user_started_idx ON public.speed_runs (user_id, started_at DESC);
GRANT SELECT ON public.speed_runs TO authenticated;
GRANT ALL ON public.speed_runs TO service_role;
ALTER TABLE public.speed_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read their own finished runs" ON public.speed_runs
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()) AND status <> 'playing');

CREATE TABLE public.daily_results (
  user_id uuid NOT NULL,
  puzzle_id text NOT NULL,
  puzzle_number integer NOT NULL,
  guesses text[] NOT NULL,
  status text NOT NULL CHECK (status IN ('won', 'lost')),
  points integer NOT NULL DEFAULT 0,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, puzzle_id)
);
GRANT SELECT ON public.daily_results TO authenticated;
GRANT ALL ON public.daily_results TO service_role;
ALTER TABLE public.daily_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read their own daily results" ON public.daily_results
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));