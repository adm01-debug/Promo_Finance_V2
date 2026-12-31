-- Cria updated_at() nas tabelas onde o gatilho genérico update_updated_at_column
-- já está instalado, mas a coluna não existe.
--
-- Por que: update_user_roles_updated_at (e os gatilhos gêmeos) executam
-- `NEW.updated_at = now()`. Em tabela sem a coluna isso aborta TODO UPDATE com
-- `record "new" has no field "updated_at"` (42703) — inclusive o ajuste de papel
-- em public.user_roles, e no replay do zero qualquer teste que daí passe morre.
-- Medido no replay: user_roles, alertas_preditivos,
-- asaas_reconciliation_suggestions, logs_conciliacao_retroativa e
-- portal_cliente_tokens estavam nesse estado. Conferido em produção: as cinco
-- já têm a coluna, então esta migration é no-op lá.
--
-- Só schema, nenhum dado tocado: ADD COLUMN nullable com default não reescreve
-- linha antiga de forma obrigatória e o valor só passa a ser preenchido no
-- próximo UPDATE, que o próprio gatilho faz.

BEGIN;

ALTER TABLE IF EXISTS public.user_roles
  ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE IF EXISTS public.alertas_preditivos
  ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE IF EXISTS public.asaas_reconciliation_suggestions
  ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE IF EXISTS public.logs_conciliacao_retroativa
  ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE IF EXISTS public.portal_cliente_tokens
  ADD COLUMN IF NOT EXISTS updated_at timestamptz;

COMMIT;
