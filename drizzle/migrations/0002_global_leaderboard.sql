ALTER TABLE public.user_settings
  ADD COLUMN display_name text CHECK (char_length(display_name) BETWEEN 2 AND 20);

CREATE INDEX daily_results_puzzle_idx ON public.daily_results (puzzle_id, points DESC);
CREATE INDEX speed_runs_board_idx ON public.speed_runs (kind, puzzle_id) WHERE status <> 'playing';

CREATE FUNCTION public.leaderboard(p_board text, p_puzzle_id text, p_limit integer, p_user uuid)
RETURNS TABLE (
  pos bigint, is_you boolean, name text, premium boolean, points bigint, games bigint,
  attempts integer, elapsed_ms integer, solved boolean
)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH scores AS (
    SELECT d.user_id, d.points::bigint AS points, 1::bigint AS games,
           cardinality(d.guesses) AS attempts, NULL::integer AS elapsed_ms,
           d.status = 'won' AS solved, d.completed_at AS at
    FROM public.daily_results d
    WHERE p_board = 'daily_today' AND d.puzzle_id = p_puzzle_id
    UNION ALL
    SELECT d.user_id, sum(d.points)::bigint, count(*)::bigint, NULL, NULL, NULL, max(d.completed_at)
    FROM public.daily_results d
    WHERE p_board = 'daily_all'
    GROUP BY d.user_id
    UNION ALL
    SELECT s.user_id, s.points::bigint, 1::bigint, cardinality(s.guesses), s.elapsed_ms,
           s.status = 'won', s.completed_at
    FROM public.speed_runs s
    WHERE p_board = 'speed_daily_today' AND s.kind = 'daily' AND s.status <> 'playing'
      AND s.puzzle_id = p_puzzle_id
    UNION ALL
    SELECT s.user_id, sum(s.points)::bigint, count(*)::bigint, NULL, NULL, NULL, max(s.completed_at)
    FROM public.speed_runs s
    WHERE p_board = 'speed_daily_all' AND s.kind = 'daily' AND s.status <> 'playing'
    GROUP BY s.user_id
    UNION ALL
    SELECT b.user_id, b.points::bigint, b.games, b.attempts, b.elapsed_ms, b.solved, b.at
    FROM (
      SELECT DISTINCT ON (s.user_id) s.user_id, s.points,
             count(*) OVER (PARTITION BY s.user_id) AS games,
             cardinality(s.guesses) AS attempts, s.elapsed_ms, s.status = 'won' AS solved,
             s.completed_at AS at
      FROM public.speed_runs s
      WHERE p_board = 'speed_regular' AND s.kind = 'regular' AND s.status <> 'playing'
      ORDER BY s.user_id, s.points DESC, s.elapsed_ms ASC
    ) b
  ),
  ranked AS (
    SELECT row_number() OVER (
             ORDER BY sc.points DESC, sc.elapsed_ms ASC NULLS LAST, sc.at ASC, sc.user_id
           ) AS pos, sc.*
    FROM scores sc
  )
  SELECT r.pos, r.user_id = p_user, us.display_name, coalesce(up.plan = 'premium', false),
         r.points, r.games, r.attempts, r.elapsed_ms, r.solved
  FROM ranked r
  LEFT JOIN public.user_settings us ON us.user_id = r.user_id
  LEFT JOIN public.user_plans up ON up.user_id = r.user_id
  WHERE r.pos <= p_limit OR r.user_id = p_user
  ORDER BY r.pos
$$;
REVOKE ALL ON FUNCTION public.leaderboard(text, text, integer, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.leaderboard(text, text, integer, uuid) TO service_role;

CREATE FUNCTION public.daily_attempts(p_puzzle_id text)
RETURNS TABLE (attempts integer, players bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE WHEN d.status = 'won' THEN cardinality(d.guesses) END, count(*)
  FROM public.daily_results d
  WHERE d.puzzle_id = p_puzzle_id
  GROUP BY 1
$$;
REVOKE ALL ON FUNCTION public.daily_attempts(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.daily_attempts(text) TO service_role;