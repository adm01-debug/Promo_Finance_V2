-- Volta: remove a coluna que esta migration criou onde ela não existia antes.
-- Em produção nada muda (as cinco já tinham a coluna): DROP IF EXISTS é no-op
-- e, ainda assim, só roda em banco descartável.
BEGIN;
ALTER TABLE IF EXISTS public.user_roles
  DROP COLUMN IF EXISTS updated_at;
ALTER TABLE IF EXISTS public.alertas_preditivos
  DROP COLUMN IF EXISTS updated_at;
ALTER TABLE IF EXISTS public.asaas_reconciliation_suggestions
  DROP COLUMN IF EXISTS updated_at;
ALTER TABLE IF EXISTS public.logs_conciliacao_retroativa
  DROP COLUMN IF EXISTS updated_at;
ALTER TABLE IF EXISTS public.portal_cliente_tokens
  DROP COLUMN IF EXISTS updated_at;
COMMIT;
