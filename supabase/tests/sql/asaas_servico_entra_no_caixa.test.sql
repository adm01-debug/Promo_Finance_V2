-- ============================================================
-- pgTAP: cobranca recebida do Asaas entra no caixa quando quem muda o status
-- e o servico (webhook/cron), sem JWT.
--
--   psql "$DATABASE_URL" -f supabase/tests/sql/asaas_servico_entra_no_caixa.test.sql
--
-- Prova o defeito do laudo do Comex (#1512): o gatilho de log de contas_receber
-- chamava registrar_evento_receber, que exigia auth.uid(); sem JWT o RAISE
-- abortava a transacao e o dinheiro nao entrava. Cada caso abaixo e um caminho
-- de dinheiro que so passa depois da 20261231200100.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(6);

CREATE TEMP TABLE _fx AS SELECT gen_random_uuid() AS otto, gen_random_uuid() AS empresa,
  gen_random_uuid() AS asaas, (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje;
CREATE TEMP TABLE _p AS SELECT 'otto' AS nome, otto AS id FROM _fx;
INSERT INTO auth.users (id, email) SELECT id, nome || '@teste.invalid' FROM _p;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, otto, '_t servico', '11444777000161' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT p.id, f.empresa, 'financeiro', true FROM _p p, _fx f;
INSERT INTO public.contas_bancarias (id, empresa_id, banco, codigo_banco, nome, agencia, conta, tipo_conta, saldo_atual)
SELECT asaas, empresa, 'Asaas', '461', '_t Asaas', '1', '1', 'corrente', 1000 FROM _fx;
CREATE TEMP TABLE _c (nome text PRIMARY KEY, id uuid DEFAULT gen_random_uuid());

-- Uma cobranca nasce por uma pessoa logada (e assim que o front cria).
CREATE FUNCTION pg_temp.cobra(p text, p_valor numeric, p_liquido numeric DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$
DECLARE c _c%ROWTYPE;
BEGIN
  INSERT INTO _c (nome) VALUES (p) RETURNING * INTO c;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', (SELECT otto FROM _fx), 'role', 'authenticated')::text, true);
  INSERT INTO public.contas_receber (id, descricao, valor, data_vencimento, status, empresa_id, cliente_nome, user_id)
  SELECT c.id, '_t ' || p, p_valor, hoje, 'pendente', empresa, '_t Cliente', otto FROM _fx;
  PERFORM set_config('request.jwt.claims', '', true);
  INSERT INTO public.asaas_payments (empresa_id, asaas_id, conta_receber_id, tipo, valor, valor_liquido, data_vencimento, status, descricao)
  SELECT empresa, 'pay_' || c.id, c.id, 'boleto', p_valor, p_liquido, hoje, 'PENDING', '_t ' || p FROM _fx;
END $$;
CREATE FUNCTION pg_temp.aviso(p text, p_status text) RETURNS text LANGUAGE sql AS $$
  SELECT status FROM public.asaas_payments WHERE conta_receber_id = (SELECT id FROM _c WHERE nome = p) $$;
CREATE FUNCTION pg_temp.situacao(p text) RETURNS text LANGUAGE sql AS $$
  SELECT status || ' ' || COALESCE(valor_recebido, 0)::numeric(12, 2) FROM public.contas_receber WHERE id = (SELECT id FROM _c WHERE nome = p) $$;
CREATE FUNCTION pg_temp.no_caixa(p text) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(string_agg(m.tipo || ' ' || m.valor::numeric(12, 2), ', ' ORDER BY m.tipo DESC, m.valor), 'nada')
    FROM public.movimentacoes m WHERE m.conta_receber_id = (SELECT id FROM _c WHERE nome = p) AND m.deleted_at IS NULL $$;
CREATE FUNCTION pg_temp.log(p text) RETURNS int LANGUAGE sql AS $$
  SELECT COUNT(*)::int FROM public.logs_baixa_automatica l WHERE l.conta_receber_id = (SELECT id FROM _c WHERE nome = p) $$;

-- 1. O servico muda o status e o dinheiro entra.
SELECT pg_temp.cobra('sa', 1000);
SELECT is(pg_temp.aviso('sa', 'RECEIVED'), 'PENDING', 'cobranca nasce pendente');
SELECT lives_ok($$ UPDATE public.asaas_payments SET status = 'RECEIVED' WHERE conta_receber_id = (SELECT id FROM _c WHERE nome = 'sa') $$,
  'servico sem JWT confirma o recebimento (antes: Acesso negado: autenticacao requerida)');
SELECT is(pg_temp.situacao('sa') || ' ' || pg_temp.no_caixa('sa'), 'pago 1000.00 entrada 1000.00', 'a conta a receber fica paga e o dinheiro entra no caixa');
SELECT cmp_ok(pg_temp.log('sa'), '>=', 2, 'o log do titulo e gravado pelo servico, sem user_id');

-- 2. A devolucao tambem entra, pelo servico.
UPDATE public.asaas_payments SET status = 'REFUNDED' WHERE conta_receber_id = (SELECT id FROM _c WHERE nome = 'sa');
SELECT cmp_ok(pg_temp.log('sa'), '>=', 3, 'devolvida tambem passa pelo servico');
SELECT is(pg_temp.situacao('sa'), 'pendente 0.00', 'a devolucao reabre a conta a receber');

SELECT * FROM finish();
ROLLBACK;
