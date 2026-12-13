ALTER TABLE public.performance_alerts ADD COLUMN IF NOT EXISTS notified_at timestamptz, ADD COLUMN IF NOT EXISTS notified_channels jsonb;
