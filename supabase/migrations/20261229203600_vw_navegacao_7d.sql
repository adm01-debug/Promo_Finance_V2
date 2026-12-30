-- N-151/N-152: KPIs de navegacao por rota e por metodo do Voltar.
--
-- Os eventos de navegacao do front (nav_page_view / nav_back) entram em
-- frontend_performance_logs com metric_name = evento, value = permanencia em
-- ms (nav_page_view) ou 0 (nav_back), rating = rotulo da rota ou metodo do
-- Voltar, url = rota redigida (UUIDs normalizados para :id) e
-- navigation_type = PUSH/POP/REPLACE ou in_app/parent.
--
-- A agregacao fica no banco pelo mesmo motivo da vw_frontend_performance_24h
-- (Etapa 221): o PostgREST corta a leitura crua em 1.000 linhas sem avisar.
-- security_invoker = true herda a RLS de admin da tabela base.
--
-- Reverter: as duas views JA existiam antes desta migration (vieram junto com
-- o hook useNavegacao7d). Ela so reescreve a definicao, entao a volta e
-- restaurar a definicao anterior — NUNCA dropar as views, que continuariam
-- sendo usadas pelo painel de navegacao.
-- Volta: CREATE OR REPLACE VIEW public.vw_navegacao_7d / _voltar_7d com a
-- definicao da versao anterior da branch claude/feat-recupera-funil-offline-261224-2350.
--
-- Recuperada da branch local claude/feat-recupera-funil-offline-261224-2350:
-- o hook useNavegacao7d (N-151/N-152) consulta estas views, mas a migration
-- nunca entrou em nenhuma outra branch. Sem ela o painel de navegacao quebra.

CREATE OR REPLACE VIEW public.vw_navegacao_7d
WITH (security_invoker = true) AS
SELECT url,
       count(*)::bigint AS visitas,
       avg(value) AS permanencia_media_ms
  FROM public.frontend_performance_logs
 WHERE metric_name = 'nav_page_view'
   AND created_at >= now() - interval '7 days'
 GROUP BY url
 ORDER BY visitas DESC;

CREATE OR REPLACE VIEW public.vw_navegacao_voltar_7d
WITH (security_invoker = true) AS
SELECT url AS origem,
       rating AS metodo,
       count(*)::bigint AS voltas
  FROM public.frontend_performance_logs
 WHERE metric_name = 'nav_back'
   AND created_at >= now() - interval '7 days'
 GROUP BY url, rating
 ORDER BY voltas DESC;

GRANT SELECT ON public.vw_navegacao_7d TO authenticated;
GRANT SELECT ON public.vw_navegacao_7d TO service_role;
GRANT SELECT ON public.vw_navegacao_voltar_7d TO authenticated;
GRANT SELECT ON public.vw_navegacao_voltar_7d TO service_role;
