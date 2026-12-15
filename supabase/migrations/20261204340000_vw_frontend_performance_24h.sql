-- Etapa 221 · Core Web Vitals do painel de admin: agregar no banco.
--
-- PerformanceMetrics.tsx lia frontend_performance_logs das ultimas 24h sem
-- limit/range e somava no cliente. Acima de 1.000 linhas o PostgREST corta a
-- resposta em silencio, e a media de LCP/FID/CLS/FCP/TTFB exibida no painel
-- passava a sair de um recorte arbitrario (inventario de 2026-12-01: 2.301
-- linhas em 24h).
--
-- A view devolve uma linha por metrica (5 linhas) e herda a RLS da tabela
-- base por security_invoker = true: a policy de SELECT ("Admins can view
-- performance logs") continua barrando quem nao e admin. A tabela nao tem
-- empresa_id — o isolamento aqui e por papel.
--
-- Reverter: DROP VIEW public.vw_frontend_performance_24h;

CREATE OR REPLACE VIEW public.vw_frontend_performance_24h
WITH (security_invoker = true) AS
SELECT metric_name,
       avg(value) AS avg_value,
       count(*)::bigint AS count
  FROM public.frontend_performance_logs
 WHERE created_at >= now() - interval '24 hours'
 GROUP BY metric_name;

GRANT SELECT ON public.vw_frontend_performance_24h TO authenticated;
GRANT SELECT ON public.vw_frontend_performance_24h TO service_role;
