-- ============================================================
-- pgTAP: o alerta de decisão atrasada fecha sozinho (migration 20261229190410)
--   psql "$DATABASE_URL" -f supabase/tests/sql/alerta_decisao_atrasada.test.sql
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(10);
-- Numa transação só, `now()` não anda: a hora de chegada precisa andar.
ALTER TABLE public.evento_inbox ALTER COLUMN recebido_em SET DEFAULT clock_timestamp();

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS empresa, gen_random_uuid() AS dono;
INSERT INTO auth.users (id, email) SELECT dono, dono || '@teste.invalid' FROM _fx;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, dono, '_t saldo', '12345678000199' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT dono, empresa, 'financeiro', true FROM _fx ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT dono, 'financeiro', true FROM _fx ON CONFLICT DO NOTHING;
INSERT INTO public.fornecedores (razao_social, cnpj, empresa_id) SELECT '_t Fabrica Saldo', '11.222.333/0001-81', empresa FROM _fx;
CREATE TEMP TABLE _oc (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());

CREATE FUNCTION pg_temp.oc(p text) RETURNS uuid LANGUAGE sql AS $$
  INSERT INTO _oc (nome) VALUES (p) ON CONFLICT (nome) DO UPDATE SET nome = excluded.nome RETURNING id $$;
-- Como a função eventos-inbox: pela API, com o papel do servidor. As travas da API valem aqui.
CREATE FUNCTION pg_temp.receber(p_tipo text, p_oc uuid, p_dados jsonb, p_quando timestamptz DEFAULT now(), p_ids jsonb DEFAULT '{}', p_origem text DEFAULT NULL, p_evento uuid DEFAULT gen_random_uuid()) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v boolean; BEGIN
  PERFORM set_config('request.jwt.claim.role', 'service_role', true), set_config('request.jwt.claims', '{"role": "service_role"}', true);
  SET LOCAL ROLE service_role;
  v := public.eventos_receber(p_evento, p_tipo, COALESCE(p_origem, CASE WHEN p_tipo IN ('triagem.ok', 'recebimento.conferido') THEN 'estoki' ELSE 'supply' END), p_quando,
    jsonb_build_object('supply_pedido_compra_id', p_oc::text) || p_ids, p_dados);
  RESET ROLE;
  PERFORM set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
  RETURN v; END $$;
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
           WHERE x IN ('ocorrencia_aberta', 'ocorrencia_sem_valor', 'aguarda_encerramento', 'triagem_parcial', 'triagem_repetida', 'recebimento_com_divergencia', 'quantidade_da_compra_nao_informada', 'compra_incompleta')), ','), ''), '')
    FROM public.pagamento_solicitado_parcelas k WHERE k.supply_pedido_compra_id = pg_temp.oc($1) AND k.parcela = 2 $$;
CREATE FUNCTION pg_temp.abre(p text, p_id text, p_min int, p_pecas numeric) RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('ocorrencia.aberta', pg_temp.oc(p), jsonb_build_object('ocorrencia_id', p || p_id, 'quantidade_divergente', p_pecas, 'motivo', 'defeito'), now() + make_interval(mins => p_min), '{}', 'estoki') $$;
CREATE FUNCTION pg_temp.resolve(p text, p_id text, p_min int, p_viu numeric) RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('ocorrencia.resolvida', pg_temp.oc(p), jsonb_build_object('ocorrencia_id', p || p_id, 'resolvida_em', now() + make_interval(mins => p_min), 'desfecho', 'aceito_sem_ajuste', 'quantidade_considerada', p_viu), now() + make_interval(mins => p_min)) $$;
CREATE FUNCTION pg_temp.compra(p text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_temp.pedido(p, 100), pg_temp.triagem(p, p || '-t', 100, 'total'); END $$;
-- O saldo e quantos alertas de decisão atrasada seguem pendentes na compra.
CREATE FUNCTION pg_temp.ve(p text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.saldo($1) || ' ' || (SELECT count(*) FROM public.alertas a, _fx WHERE a.user_id = dono AND a.entidade_id::text = pg_temp.oc($1)::text AND a.titulo = 'Ocorrência corrigida depois da decisão' AND a.status IS DISTINCT FROM 'resolvido') $$;

-- 1. A decisão viu 8 peças e chegou antes da correção de 5 para 8.
SELECT pg_temp.compra('A'), pg_temp.abre('A', '1', 1, 5), pg_temp.resolve('A', '1', 3, 8);
SELECT is(pg_temp.ve('A'), 'aguardando_gatilho ocorrencia_aberta 1', 'decisão antes da correção: o saldo espera, com o alerta');
SELECT pg_temp.abre('A', '1', 2, 8);
SELECT is(pg_temp.ve('A'), 'liberada 0', 'chegou a correção que ela já considerava: o saldo sai e o alerta fecha');
SELECT is((SELECT count(*)::int FROM public.alertas a, _fx WHERE a.user_id = dono AND a.entidade_id::text = pg_temp.oc('A')::text AND a.lido AND a.status = 'resolvido'), 1, 'o alerta fica no histórico, como resolvido');

-- 2. A decisão viu 5, e a correção era 8: o alerta tem motivo e fica até a decisão nova.
SELECT pg_temp.compra('B'), pg_temp.abre('B', '1', 1, 5), pg_temp.abre('B', '1', 2, 8), pg_temp.resolve('B', '1', 3, 5);
SELECT is(pg_temp.ve('B'), 'aguardando_gatilho ocorrencia_aberta 1', 'decisão que não viu a correção: segura e avisa');
SELECT pg_temp.triagem('B', 'B-t', 100, 'total', 4);
SELECT is(pg_temp.ve('B'), 'aguardando_gatilho ocorrencia_aberta 1', 'outro aviso da compra não fecha o alerta');
SELECT pg_temp.resolve('B', '1', 5, 8);
SELECT is(pg_temp.ve('B'), 'liberada 0', 'decisão nova, vendo 8: solta e fecha');

-- 3. Duas ocorrências na mesma compra, as duas com decisão atrasada.
SELECT pg_temp.compra('C'), pg_temp.abre('C', '1', 1, 5), pg_temp.abre('C', '2', 1, 3), pg_temp.resolve('C', '1', 3, 8), pg_temp.resolve('C', '2', 3, 4);
SELECT is(pg_temp.ve('C'), 'aguardando_gatilho ocorrencia_aberta 2', 'duas decisões atrasadas: dois alertas');
SELECT pg_temp.abre('C', '1', 2, 8);
SELECT is(pg_temp.ve('C'), 'aguardando_gatilho ocorrencia_aberta 2', 'uma acertou e a outra não: ainda há o que decidir');
SELECT pg_temp.abre('C', '2', 2, 4);
SELECT is(pg_temp.ve('C'), 'liberada 0', 'as duas acertaram: fecha');

-- 4. Ocorrência ainda sem decisão segura o saldo, mas não segura este alerta.
SELECT pg_temp.compra('D'), pg_temp.abre('D', '1', 1, 5), pg_temp.resolve('D', '1', 3, 8), pg_temp.abre('D', '2', 1, 3), pg_temp.abre('D', '1', 2, 8);
SELECT is(pg_temp.ve('D'), 'aguardando_gatilho ocorrencia_aberta 0', 'outra ocorrência, sem decisão: o saldo espera, sem pedir decisão nova');

SELECT * FROM finish();
ROLLBACK;
