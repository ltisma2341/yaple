DROP POLICY "Players read their own finished runs" ON public.speed_runs;
REVOKE SELECT ON public.speed_runs FROM authenticated;