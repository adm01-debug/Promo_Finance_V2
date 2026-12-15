-- Agenda a sincronização das fontes externas (ADR-0004, decisão de espelho
-- por rotina). Sem este job, `sync_fontes` existe e as tabelas `espelho_*`
-- ficam vazias: o espelho não é feito, e o Financeiro continua lendo cópia
-- velha de cliente, produto e colaborador.
--
-- Cadência: 6 vezes ao dia (`0 */4 * * *`, em UTC). A fonte é cadastro mestre,
-- que muda pouco; de hora em hora gastaria quota do PostgREST das fontes sem
-- ganho. Cada fonte tem o seu `intervalo_minutos` em `sync_fontes` para ajuste
-- fino depois, sem tocar nesta migration.
--
-- Autenticação: a edge `sincronizar-espelho-fontes` chama
-- `exigirChamadaInterna(req, 'sincronizar_espelho')`, que lê a linha
-- `integration_secrets.chave = 'sincronizar_espelho'` (ou a env
-- `INTERNAL_SECRET_SINCRONIZAR_ESPELHO`). Sem essa linha a função responde 401
-- e a rotina registra o erro em `sync_fontes.ultimo_erro` — falha visível,
-- não silêncio. A migration cria a linha com segredo aleatório de 32 bytes.

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Segredo da automação: gerado pelo banco, nunca escrito em código.
INSERT INTO public.integration_secrets (chave, descricao)
VALUES (
  'sincronizar_espelho',
  'x-internal-secret da edge sincronizar-espelho-fontes (espelho das fontes externas, ADR-0004)'
)
ON CONFLICT (chave) DO NOTHING;

CREATE OR REPLACE FUNCTION public.invocar_sincronizar_espelho()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, net, extensions
AS $$
DECLARE
  v_secret text;
  v_request_id bigint;
BEGIN
  SELECT valor
    INTO v_secret
    FROM public.integration_secrets
   WHERE chave = 'sincronizar_espelho'
   LIMIT 1;

  IF v_secret IS NULL OR length(v_secret) < 32 THEN
    RAISE EXCEPTION 'Secret sincronizar_espelho ausente ou inválido em integration_secrets';
  END IF;

  SELECT net.http_post(
    url := 'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/sincronizar-espelho-fontes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-secret', v_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  ) INTO v_request_id;

  RETURN v_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.invocar_sincronizar_espelho() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.invocar_sincronizar_espelho() TO service_role;

DO $$
BEGIN
  PERFORM cron.unschedule('sincronizar-espelho-fontes')
  WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sincronizar-espelho-fontes');

  PERFORM cron.schedule(
    'sincronizar-espelho-fontes',
    '0 */4 * * *',
    'SELECT public.invocar_sincronizar_espelho();'
  );
END;
$$;