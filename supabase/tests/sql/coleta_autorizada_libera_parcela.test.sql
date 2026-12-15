-- ============================================================
-- pgTAP: evento 18 do kit (`compra.coleta_autorizada`) libera a parcela de
-- gravação externa, e o nome antigo (`coleta.liberada`) continua valendo.
--
-- Migration sob teste: 20261219170000_coleta_autorizada_e_duplicidade_tipo_array.sql
--   psql "$DATABASE_URL" -f supabase/tests/sql/coleta_autorizada_libera_parcela.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(9);

CREATE TEMP TABLE _fx AS
SELECT
  gen_random_uuid() AS empresa,
  '12345678000199'::text AS cnpj_emp,
  gen_random_uuid() AS forn,
  gen_random_uuid() AS oc_kit,
  gen_random_uuid() AS ev_pag_kit,
  gen_random_uuid() AS ev_coleta_kit,
  gen_random_uuid() AS oc_antigo,
  gen_random_uuid() AS ev_pag_antigo,
  gen_random_uuid() AS ev_coleta_antigo,
  gen_random_uuid() AS dono;
GRANT SELECT ON _fx TO anon, authenticated;

INSERT INTO auth.users (id, email)
SELECT dono, dono::text || '@teste.invalid' FROM _fx
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, dono, '_t Promo coleta', cnpj_emp FROM _fx;
INSERT INTO public.fornecedores (id, razao_social, cnpj, empresa_id)
SELECT forn, '_t Gravadora Coleta', '11.222.333/0001-81', empresa FROM _fx;

CREATE FUNCTION pg_temp.oc_com_coleta(p_oc uuid, p_numero text)
RETURNS jsonb LANGUAGE sql AS $fn$
  SELECT jsonb_build_object(
    'compra', jsonb_build_object('id', p_oc, 'numero', p_numero, 'valor_total', 800,
                                 'moeda', 'BRL'),
    'favorecido', jsonb_build_object('tipo', 'fornecedor', 'cnpj', '11222333000181',
                                     'razao_social', '_t Gravadora Coleta'),
    'empresa_pagadora', jsonb_build_object('cnpj', (SELECT cnpj_emp FROM _fx),
                                           'razao_social', 'Promo'),
    'banco_pagador', 'inter',
    'prioridade', 'diaria',
    'forma_pagamento', 'pix',
    'parcelas', jsonb_build_array(
      jsonb_build_object('parcela', 1, 'idempotency_key', p_oc::text || ':1',
                         'pagamento_id', gen_random_uuid(), 'numero', 'PAG-1',
                         'percentual', 100, 'valor', 800,
                         'gatilho', 'coleta_liberada', 'vencimento', CURRENT_DATE + 30)))
$fn$;

CREATE FUNCTION pg_temp.receber(p_ev uuid, p_tipo text, p_oc uuid, p_dados jsonb,
                                p_origem text DEFAULT 'supply')
RETURNS boolean LANGUAGE sql AS $fn$
  SELECT public.eventos_receber(p_ev, p_tipo, p_origem, now(),
    jsonb_build_object('supply_pedido_compra_id', p_oc::text), p_dados)
$fn$;

-- 1..3: as duas OCs nascem com a parcela presa no gatilho de coleta
SELECT ok(pg_temp.receber(ev_pag_kit, 'pagamento.solicitado', oc_kit,
  pg_temp.oc_com_coleta(oc_kit, 'OC-KIT')), 'OC do kit é recebida') FROM _fx;
SELECT is((SELECT p.liberacao_status FROM public.pagamento_solicitado_parcelas p, _fx
            WHERE p.supply_pedido_compra_id = oc_kit),
  'aguardando_gatilho', 'parcela de gravação externa aguarda a coleta') FROM _fx;

SELECT ok(pg_temp.receber(ev_pag_antigo, 'pagamento.solicitado', oc_antigo,
  pg_temp.oc_com_coleta(oc_antigo, 'OC-ANTIGA')), 'OC do nome antigo é recebida') FROM _fx;

-- 4..5: `compra.coleta_autorizada` (evento 18) libera
SELECT ok(pg_temp.receber(ev_coleta_kit, 'compra.coleta_autorizada', oc_kit,
  jsonb_build_object('autorizada_em', now(), 'tipo_coleta', 'externa')),
  'compra.coleta_autorizada é processado') FROM _fx;
SELECT is((SELECT p.liberacao_status FROM public.pagamento_solicitado_parcelas p, _fx
            WHERE p.supply_pedido_compra_id = oc_kit),
  'liberada', 'evento 18 do kit libera a parcela de gravação externa') FROM _fx;

-- 6..7: nome antigo continua valendo (retrocompatibilidade)
SELECT ok(pg_temp.receber(ev_coleta_antigo, 'coleta.liberada', oc_antigo,
  jsonb_build_object('compra', jsonb_build_object('id', oc_antigo))),
  'coleta.liberada continua processado') FROM _fx;
SELECT is((SELECT p.liberacao_status FROM public.pagamento_solicitado_parcelas p, _fx
            WHERE p.supply_pedido_compra_id = oc_antigo),
  'liberada', 'nome antigo não regrediu') FROM _fx;

-- 8..9: a conta perde a tag de espera e ganha a marca de liberação
SELECT ok((SELECT NOT ('aguardando_coleta_liberada' = ANY (c.tags))
             FROM public.contas_pagar c, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc_kit::text),
  'tag de espera removida da conta') FROM _fx;
SELECT is((SELECT c.metadata ->> 'liberacao' FROM public.contas_pagar c, _fx
            WHERE c.metadata ->> 'supply_pedido_compra_id' = oc_kit::text),
  'liberada', 'conta marcada como liberada') FROM _fx;

SELECT * FROM finish();
ROLLBACK;
