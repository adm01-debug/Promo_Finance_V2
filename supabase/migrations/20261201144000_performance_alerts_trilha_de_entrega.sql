-- Trilha de entrega do alerta de performance: duas colunas aditivas em
-- public.performance_alerts.
--
-- O que estava quebrado: a Edge Function notify-performance-alert
-- (supabase/functions/notify-performance-alert/index.ts:130-136) registrava o
-- envio em public.query_telemetry com as colunas `source`, `message` e
-- `metadata` -- que NÃO existem nessa tabela (colunas reais: id, operation,
-- table_name, rpc_name, duration_ms, record_count, query_limit, query_offset,
-- count_mode, severity, error_message, user_id, created_at, empresa_id). O
-- insert falhava sempre, dentro de um try/catch que engolia o erro, e o tipo
-- do parâmetro era Record<string, unknown>, então o TypeScript não acusava.
-- Resultado: nenhuma notificação enviada deixava rastro, e não havia como
-- saber se o dono foi avisado.
--
-- Por que aqui e não em public.alerts_sent: aquela tabela existe e tem as
-- colunas certas (channel, recipient, status, delivered_at), mas
-- `alerts_sent.alert_id` é FOREIGN KEY para public.alerts(id) -- outra tabela,
-- de outro domínio. Gravar o id de um performance_alerts ali violaria a FK.
-- A trilha fica na própria linha do alerta, que é quem a tela de
-- /admin/telemetria já lê (src/components/admin/telemetry/PerformanceAlertsPanel.tsx:91).
--
-- Aditivo e nullable: nenhuma linha existente muda, nenhum default novo, nada
-- é reescrito. Quem já gravava alerta continua gravando igual.
-- Sem CONCURRENTLY (não há índice aqui, e o gateway transacional recusa).

ALTER TABLE public.performance_alerts
  ADD COLUMN IF NOT EXISTS notified_at timestamptz,
  ADD COLUMN IF NOT EXISTS notified_channels jsonb;

COMMENT ON COLUMN public.performance_alerts.notified_at IS
  'Quando a notificacao saiu com sucesso em pelo menos um canal. NULL = ninguem foi avisado (canal ausente, provedor recusou ou a funcao nao rodou).';

COMMENT ON COLUMN public.performance_alerts.notified_channels IS
  'Resultado por canal da ultima tentativa de notificacao: {"slack":{"status":200,"ok":true},"email":{...}}. {} significa que nenhum canal estava configurado.';
