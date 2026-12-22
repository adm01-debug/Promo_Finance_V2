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
-- Reverter: DROP VIEW public.vw_navegacao_7d; DROP VIEW public.vw_navegacao_voltar_7d;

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

-- N-157: funil das tarefas-nucleo nos ultimos 7 dias.
--
-- Cada tentativa grava tres eventos correlacionados pelo `url` (o
-- `urlComSessao` do task-funnel isola a aba): iniciar, e depois concluir ou
-- abandonar. A agregacao roda aqui para o painel nao depender do corte de
-- 1.000 linhas do PostgREST.
CREATE OR REPLACE VIEW public.vw_funil_tarefas_7d
WITH (security_invoker = true) AS
SELECT rating AS tarefa,
       count(*) FILTER (WHERE navigation_type = 'iniciar')::bigint AS iniciadas,
       count(*) FILTER (WHERE navigation_type = 'concluir')::bigint AS concluidas,
       count(*) FILTER (WHERE navigation_type = 'abandonar')::bigint AS abandonadas,
       avg(value) FILTER (WHERE navigation_type = 'concluir') AS duracao_media_ms,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY value)
         FILTER (WHERE navigation_type = 'concluir') AS p50_ms,
       percentile_cont(0.75) WITHIN GROUP (ORDER BY value)
         FILTER (WHERE navigation_type = 'concluir') AS p75_ms
  FROM public.frontend_performance_logs
 WHERE metric_name = 'task_funnel'
   AND created_at >= now() - interval '7 days'
 GROUP BY rating
 ORDER BY 2 DESC;

GRANT SELECT ON public.vw_funil_tarefas_7d TO authenticated;
GRANT SELECT ON public.vw_funil_tarefas_7d TO service_role;

-- Reverter: DROP VIEW public.vw_funil_tarefas_7d;
