-- Resgatado de volume Docker orfao (esquema 3932d39e9101); NAO e migration.
-- Itens: TRIGGER:set_updated_at_8dec7ce0a31888031a79, TRIGGER:set_updated_at_d93c3adef07f4b4861ed, TRIGGER:set_updated_at_0baf5861928358058458, TABLE:frontend_error_logs_2026_12, TRIGGER:set_updated_at_c6af87048e385d16c9ae, TRIGGER:set_updated_at_2c66c36d5e34d044e6d7, TRIGGER:set_updated_at_90a68e3386bf29750f15
-- Bancos de origem (exemplos): supabase_db_/postgres (+0)

CREATE TABLE public.frontend_error_logs_2026_12 (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    error_message text,
    error_stack text,
    url text,
    user_agent text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    severity text DEFAULT 'error'::text NOT NULL,
    CONSTRAINT frontend_error_logs_payload_bounds CHECK (((length(COALESCE(error_message, ''::text)) <= 2000) AND (length(COALESCE(error_stack, ''::text)) <= 8000) AND (length(COALESCE(url, ''::text)) <= 2000) AND (length(COALESCE(user_agent, ''::text)) <= 500) AND (pg_column_size(COALESCE(metadata, '{}'::jsonb)) <= 16384))),
    CONSTRAINT frontend_error_logs_severity_check CHECK ((severity = ANY (ARRAY['error'::text, 'warning'::text, 'critical'::text])))
);
ALTER TABLE ONLY public.frontend_error_logs ATTACH PARTITION public.frontend_error_logs_2026_12 FOR VALUES FROM ('2026-12-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');
ALTER TABLE ONLY public.frontend_error_logs_2026_12
    ADD CONSTRAINT frontend_error_logs_2026_12_pkey PRIMARY KEY (id, created_at);
CREATE INDEX frontend_error_logs_2026_12_created_at_idx ON public.frontend_error_logs_2026_12 USING btree (created_at DESC);
CREATE INDEX frontend_error_logs_2026_12_severity_created_at_idx ON public.frontend_error_logs_2026_12 USING btree (severity, created_at DESC);
CREATE INDEX frontend_error_logs_2026_12_user_id_created_at_idx ON public.frontend_error_logs_2026_12 USING btree (user_id, created_at DESC);
CREATE TRIGGER set_updated_at_0baf5861928358058458 BEFORE UPDATE ON public.regras_contabilizacao_automatica FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER set_updated_at_2c66c36d5e34d044e6d7 BEFORE UPDATE ON public.configuracoes_receber FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER set_updated_at_8dec7ce0a31888031a79 BEFORE UPDATE ON public.account_lockouts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER set_updated_at_90a68e3386bf29750f15 BEFORE UPDATE ON public.user_demonstrativo_preferences FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER set_updated_at_c6af87048e385d16c9ae BEFORE UPDATE ON public.configuracoes_duplicidade FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER set_updated_at_d93c3adef07f4b4861ed BEFORE UPDATE ON public.plano_contas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
ALTER TABLE public.frontend_error_logs_2026_12 ENABLE ROW LEVEL SECURITY;
