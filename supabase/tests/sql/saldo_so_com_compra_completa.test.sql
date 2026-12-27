-- ============================================================
-- pgTAP: saldo do fabricado só com a compra completa (migration 20261229140000)
--   psql "$DATABASE_URL" -f supabase/tests/sql/saldo_so_com_compra_completa.test.sql
-- Tudo entra pela caixa de entrada, como em produção. Dentro de BEGIN/ROLLBACK.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(19);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS empresa, gen_random_uuid() AS dono;
INSERT INTO auth.users (id, email) SELECT dono, dono || '@teste.invalid' FROM _fx;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, dono, '_t saldo', '12345678000199' FROM _fx;
INSERT INTO public.fornecedores (razao_social, cnpj, empresa_id) SELECT '_t Fabrica Saldo', '11.222.333/0001-81', empresa FROM _fx;
CREATE TEMP TABLE _oc (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());

CREATE FUNCTION pg_temp.oc(p text) RETURNS uuid LANGUAGE sql AS $$
  INSERT INTO _oc (nome) VALUES (p) ON CONFLICT (nome) DO UPDATE SET nome = excluded.nome RETURNING id $$;
CREATE FUNCTION pg_temp.receber(p_tipo text, p_oc uuid, p_dados jsonb, p_quando timestamptz DEFAULT now()) RETURNS boolean LANGUAGE sql AS $$
  SELECT public.eventos_receber(gen_random_uuid(), p_tipo, CASE WHEN p_tipo = 'triagem.ok' THEN 'estoki' ELSE 'supply' END, p_quando,
    jsonb_build_object('supply_pedido_compra_id', p_oc::text), p_dados) $$;
-- Compra de R$ 1.000: metade na entrada, metade no saldo que espera a triagem.
CREATE FUNCTION pg_temp.pedido(p text, p_quantidade numeric, p_gatilho text DEFAULT 'triagem_aprovada') RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('pagamento.solicitado', o, jsonb_build_object(
    'compra', jsonb_strip_nulls(jsonb_build_object('id', o, 'numero', p, 'valor_total', 1000, 'moeda', 'BRL', 'quantidade_total', p_quantidade)),
    'favorecido', jsonb_build_object('tipo', 'fornecedor', 'cnpj', '11222333000181', 'razao_social', '_t Fabrica Saldo'),
    'empresa_pagadora', jsonb_build_object('cnpj', '12345678000199', 'razao_social', 'Promo'),
    'banco_pagador', 'inter', 'prioridade', 'diaria', 'forma_pagamento', 'pix',
    'parcelas', jsonb_build_array(
      jsonb_build_object('parcela', 1, 'idempotency_key', o || ':1', 'pagamento_id', gen_random_uuid(), 'numero', 'P1', 'percentual', 50, 'valor', 500, 'gatilho', 'entrada', 'vencimento', CURRENT_DATE + 1),
      jsonb_build_object('parcela', 2, 'idempotency_key', o || ':2', 'pagamento_id', gen_random_uuid(), 'numero', 'P2', 'percentual', 50, 'valor', 500, 'gatilho', p_gatilho, 'vencimento', CURRENT_DATE + 30))))
    FROM pg_temp.oc(p) o $$;
CREATE FUNCTION pg_temp.triagem(p text, p_lote text, p_aprovada numeric, p_liberacao text, p_min int DEFAULT 0) RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('triagem.ok', pg_temp.oc(p), jsonb_strip_nulls(jsonb_build_object('estoki_triagem_id', p_lote, 'lote', p_lote,
    'liberacao', p_liberacao, 'quantidade_recebida', p_aprovada, 'quantidade_aprovada', p_aprovada, 'aprovado_em', now())), now() + make_interval(mins => p_min)) $$;
CREATE FUNCTION pg_temp.saldo(p text) RETURNS text LANGUAGE sql AS $$
  SELECT k.liberacao_status || COALESCE(' ' || NULLIF(array_to_string(ARRAY(SELECT x FROM unnest(k.pendencias) x
           WHERE x IN ('triagem_parcial', 'quantidade_da_compra_nao_informada', 'compra_incompleta')), ','), ''), '')
    FROM public.pagamento_solicitado_parcelas k WHERE k.supply_pedido_compra_id = pg_temp.oc($1) AND k.parcela = 2 $$;
CREATE FUNCTION pg_temp.paga(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.contas_pagar SET status = 'pago', valor_pago = valor
   WHERE id = (SELECT conta_pagar_id FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = pg_temp.oc(p) AND parcela = 2);
  RETURN 'pagou';
EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;

-- 1. 60 de 100 peças ------------------------------------------------------------------
SELECT pg_temp.pedido('A', 100);
SELECT is(pg_temp.saldo('A'), 'aguardando_gatilho', 'o saldo nasce retido');
SELECT ok(pg_temp.triagem('A', 'lote-1', 60, 'total'), 'chegam 60 de 100, lote todo aprovado');
SELECT is(pg_temp.saldo('A'), 'aguardando_gatilho compra_incompleta', '60 de 100 não liberam o saldo, com o motivo');
SELECT is(pg_temp.paga('A'), 'Parcela aguardando o gatilho "triagem_aprovada": ainda não pode ser paga', 'e a conta não é paga');
SELECT pg_temp.triagem('A', 'lote-1', 60, 'total', 1);
SELECT is(pg_temp.saldo('A'), 'aguardando_gatilho compra_incompleta', 'o mesmo lote reenviado não conta duas vezes');
SELECT pg_temp.triagem('A', 'lote-2', 40, 'total', 2);
SELECT is(pg_temp.saldo('A'), 'liberada', 'com as outras 40, libera e o motivo sai');
SELECT is((SELECT count(*)::int FROM public.contas_pagar c WHERE c.metadata ->> 'supply_pedido_compra_id' = pg_temp.oc('A')::text AND c.metadata ->> 'liberacao' = 'liberada'), 2, 'entrada e saldo liberados');

-- 2. Reprovadas e repescagem -----------------------------------------------------------
SELECT pg_temp.pedido('B', 100);
SELECT pg_temp.triagem('B', 'b1', 70, 'parcial');
SELECT is(pg_temp.saldo('B'), 'aguardando_gatilho triagem_parcial', 'triagem parcial não libera');
SELECT pg_temp.triagem('B', 'b2', 30, 'total', 1);
SELECT is(pg_temp.saldo('B'), 'liberada', 'as 30 repostas completam a compra');

-- 3. Sem a informação, fica retido ---------------------------------------------------------
SELECT pg_temp.pedido('C', NULL);
SELECT pg_temp.triagem('C', 'c1', 100, 'total');
SELECT is(pg_temp.saldo('C'), 'aguardando_gatilho quantidade_da_compra_nao_informada', 'o Supply não disse a quantidade: retido');
SELECT pg_temp.pedido('D', 100);
SELECT pg_temp.triagem('D', 'd1', 100, NULL);
SELECT is(pg_temp.saldo('D'), 'aguardando_gatilho triagem_parcial', 'triagem sem dizer se é total: retido');

-- 4. A triagem chega antes do pedido de pagamento --------------------------------------------
SELECT pg_temp.triagem('E', 'e1', 60, 'total');
SELECT pg_temp.pedido('E', 100);
SELECT is(pg_temp.saldo('E'), 'aguardando_gatilho compra_incompleta', '60 de 100 antes do pedido: nasce retido');
SELECT pg_temp.triagem('F', 'f1', 100, 'total');
SELECT pg_temp.pedido('F', 100);
SELECT is(pg_temp.saldo('F'), 'liberada', '100 de 100 antes do pedido: nasce liberado');
SELECT is((SELECT i.tipo FROM public.pagamento_solicitado_parcelas p JOIN public.evento_inbox i ON i.evento_id = p.liberada_por_evento_id
            WHERE p.supply_pedido_compra_id = pg_temp.oc('F') AND p.parcela = 2), 'triagem.ok', 'com o evento que liberou');

-- 5. O resto não muda ---------------------------------------------------------------------------
SELECT is((SELECT count(*)::int FROM public.pagamento_solicitado_parcelas WHERE parcela = 1 AND liberacao_status <> 'liberada'), 0, 'entrada sempre liberada');
SELECT pg_temp.pedido('G', NULL, 'coleta_liberada');
SELECT pg_temp.receber('compra.coleta_autorizada', pg_temp.oc('G'), jsonb_build_object('autorizada_em', now()));
SELECT is(pg_temp.saldo('G'), 'liberada', 'gravação externa segue com a coleta');
SELECT pg_temp.pedido('H', 100);
SELECT pg_temp.triagem('A', 'lote-9', 100, 'total', 3);
SELECT is(pg_temp.saldo('H'), 'aguardando_gatilho', 'triagem de outra compra não mexe nesta');
SELECT pg_temp.triagem('H', 'h1', 120, 'total');
SELECT is(pg_temp.saldo('H'), 'liberada', 'entrega a mais também completa');
SELECT ok(NOT has_function_privilege('authenticated', 'private.liberar_parcelas(uuid,uuid,text)', 'EXECUTE')
      AND NOT has_function_privilege('authenticated', 'private.saldo_retido(uuid,text,jsonb)', 'EXECUTE'), 'só o servidor libera');

SELECT * FROM finish();
ROLLBACK;
