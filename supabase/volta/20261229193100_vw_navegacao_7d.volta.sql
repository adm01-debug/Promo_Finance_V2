-- Volta de 20261229193100_vw_navegacao_7d.sql (PR #1475).
--
-- public.vw_navegacao_7d e public.vw_navegacao_voltar_7d JA EXISTIAM em
-- producao antes da #1475. A migration apenas reescreve o corpo com
-- security_invoker = true e regranta SELECT para authenticated e service_role.
-- Por isso a volta NAO dropa as views: devolve o corpo original, medido na
-- copia de ensaio da producao.
\set ON_ERROR_STOP on

BEGIN;

DO $guarda$
BEGIN
  IF to_regclass('public.vw_navegacao_7d') IS NULL
     OR to_regclass('public.vw_navegacao_voltar_7d') IS NULL THEN
    RAISE EXCEPTION
      'vw_navegacao_7d ou vw_navegacao_voltar_7d nao existe. A volta nao cria view: nao havia nada a desfazer.';
  END IF;
END
$guarda$;

CREATE OR REPLACE VIEW public.vw_navegacao_7d AS
SELECT url,
       count(*)::bigint AS visitas,
       avg(value) AS permanencia_media_ms
  FROM public.frontend_performance_logs
 WHERE metric_name = 'nav_page_view'
   AND created_at >= now() - interval '7 days'
 GROUP BY url
 ORDER BY count(*) DESC;

CREATE OR REPLACE VIEW public.vw_navegacao_voltar_7d AS
SELECT url AS origem,
       rating AS metodo,
       count(*)::bigint AS voltas
  FROM public.frontend_performance_logs
 WHERE metric_name = 'nav_back'
   AND created_at >= now() - interval '7 days'
 GROUP BY url, rating
 ORDER BY count(*) DESC;

COMMIT;
