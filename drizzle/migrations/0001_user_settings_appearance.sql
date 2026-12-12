CREATE TABLE public.user_settings (
  user_id uuid PRIMARY KEY,
  theme text NOT NULL DEFAULT 'navy',
  tile_style text NOT NULL DEFAULT 'classic',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.user_settings TO authenticated;
GRANT ALL ON public.user_settings TO service_role;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read their own settings" ON public.user_settings
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));