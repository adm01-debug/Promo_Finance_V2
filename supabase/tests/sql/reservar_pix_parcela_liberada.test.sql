-- ============================================================
-- pgTAP: reservar_pix_fornecedor respeita o gate de parcela liberada (EX-02)
-- ------------------------------------------------------------
-- DD-48 / RN-34: um pagamento de fornecedor com parcela vinculada a um
-- gatilho de liberação (entrada, triagem_aprovada, recebimento_conferido,
-- coleta_liberada) só pode se tornar PIX real depois que a parcela estiver
-- 'liberada'. O trigger trg_contas_pagar_parcela_liberada (ver
-- 20261214100100_recebe_pagamento_solicitado.sql) só impede marcar
-- contas_pagar como pago — mas reservar_pix_fornecedor insere em
-- asaas_transfers (o disparo real do PIX) sem passar por esse trigger.
-- Este teste é estático (pg_get_functiondef), não behavioral: cobre que
-- o gate foi adicionado ao corpo da função e que nada essencial do que já
-- existia foi removido junto. Não substitui um teste de execução real
-- contra um banco com os fixtures de trava_pix_fornecedor.test.sql — isso
-- fica para quando houver um ambiente com SUPABASE_DB_URL para rodá-lo.
--
-- Como rodar:
--   psql "$DATABASE_URL" -f supabase/tests/sql/reservar_pix_parcela_liberada.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(5);

SELECT ok(
  EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'reservar_pix_fornecedor'),
  'public.reservar_pix_fornecedor deve existir'
);

SELECT ok(
  position('pagamento_solicitado_parcelas' IN pg_get_functiondef('public.reservar_pix_fornecedor'::regprocedure)) > 0,
  'reservar_pix_fornecedor deve consultar pagamento_solicitado_parcelas (gate DD-48/RN-34)'
);

SELECT ok(
  position('parcela_aguardando_gatilho' IN pg_get_functiondef('public.reservar_pix_fornecedor'::regprocedure)) > 0,
  'reservar_pix_fornecedor deve poder retornar o código parcela_aguardando_gatilho'
);

SELECT ok(
  position('asaas_transfers' IN pg_get_functiondef('public.reservar_pix_fornecedor'::regprocedure)) > 0,
  'regressão: INSERT em asaas_transfers (disparo real do PIX) deve permanecer na função'
);

SELECT ok(
  position('pg_advisory_xact_lock' IN pg_get_functiondef('public.reservar_pix_fornecedor'::regprocedure)) > 0,
  'regressão: lock por fornecedor (concorrência) deve permanecer na função'
);

SELECT * FROM finish();

ROLLBACK;
