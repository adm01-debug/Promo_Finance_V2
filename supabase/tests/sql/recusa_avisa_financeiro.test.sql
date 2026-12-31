-- ============================================================
-- pgTAP: aviso de compra recusado vira alerta para o Financeiro (migration 20261229190420)
--   psql "$DATABASE_URL" -f supabase/tests/sql/recusa_avisa_financeiro.test.sql
-- Os avisos entram pela caixa de entrada, com o papel do servidor, como em produção.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(26);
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
-- Alertas de recusa pendentes: "quantos | mensagem".
CREATE FUNCTION pg_temp.alertas(p_todos boolean DEFAULT false) RETURNS bigint LANGUAGE sql AS $$
  SELECT count(*) FROM public.alertas a, _fx WHERE a.user_id = dono AND a.tipo = 'aviso_recusado' AND (p_todos OR a.status IS DISTINCT FROM 'resolvido') $$;
CREATE FUNCTION pg_temp.mensagem(p_evento uuid) RETURNS text LANGUAGE sql AS $$
  SELECT a.mensagem FROM public.alertas a, _fx WHERE a.user_id = dono AND a.tipo = 'aviso_recusado' AND a.metadata ->> 'evento_id' = $1::text $$;
CREATE FUNCTION pg_temp.parcelas(p text) RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(c.valor::numeric(12, 2)::text, ' ' ORDER BY k.parcela) FROM public.pagamento_solicitado_parcelas k JOIN public.contas_pagar c ON c.id = k.conta_pagar_id WHERE k.supply_pedido_compra_id = pg_temp.oc($1) $$;
-- Outra pessoa do Financeiro, de outra empresa: não deve receber.
CREATE TEMP TABLE _outra AS SELECT gen_random_uuid() AS empresa, gen_random_uuid() AS pessoa;
INSERT INTO auth.users (id, email) SELECT pessoa, pessoa || '@teste.invalid' FROM _outra;
INSERT INTO public.empresas (id, user_id, razao_social, cnpj) SELECT empresa, pessoa, '_t outra', '22555888000172' FROM _outra;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo) SELECT pessoa, empresa, 'financeiro', true FROM _outra ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles (user_id, role, is_active) SELECT pessoa, 'financeiro', true FROM _outra ON CONFLICT DO NOTHING;
CREATE FUNCTION pg_temp.da_outra() RETURNS bigint LANGUAGE sql AS $$ SELECT count(*) FROM public.alertas a, _outra WHERE a.user_id = pessoa AND a.tipo = 'aviso_recusado' $$;
-- O mesmo pedido com outro valor total: as parcelas não fecham com a compra.
CREATE FUNCTION pg_temp.reenvia(p text, p_total numeric, p_evento uuid) RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('pagamento.solicitado', pg_temp.oc($1), jsonb_set(jsonb_set(jsonb_set(i.dados, '{compra,valor_total}', to_jsonb($2)), '{parcelas,0,valor}', to_jsonb($2 / 2)), '{parcelas,1,valor}', to_jsonb($2 / 2)), now(), '{}', 'supply', $3)
    FROM public.evento_inbox i WHERE i.tipo = 'pagamento.solicitado' AND i.ids ->> 'supply_pedido_compra_id' = pg_temp.oc($1)::text ORDER BY i.recebido_em LIMIT 1 $$;

-- 1. Pedido reenviado com outro valor -------------------------------------------------------------------
SELECT pg_temp.pedido('A', 100);
SELECT is(pg_temp.alertas(), 0::bigint, 'pedido aceito: nenhum alerta');
CREATE TEMP TABLE _e AS SELECT gen_random_uuid() AS a, gen_random_uuid() AS b, gen_random_uuid() AS c, gen_random_uuid() AS d;
GRANT SELECT ON _e TO PUBLIC;
SELECT ok(pg_temp.reenvia('A', 1200, a), 'quem mandou continua recebendo "ok"') FROM _e;
SELECT is(pg_temp.parcelas('A'), '500.00 500.00', 'as parcelas não mudam');
SELECT is(pg_temp.alertas(), 1::bigint, 'e o Financeiro recebe um alerta');
SELECT matches(pg_temp.mensagem((SELECT a FROM _e)), '^Compra A: o pedido de pagamento mandado por Compras não foi aceito\. Motivo: .*Cancele e refaça o pedido de pagamento\. As parcelas continuam como estavam\.', 'com a compra, o motivo e o que fazer');
SELECT is(pg_temp.da_outra(), 0::bigint, 'só a empresa da compra recebe');

-- 2. Nova tentativa do mesmo aviso ----------------------------------------------------------------------
SELECT public.eventos_reprocessar_entrada(a) FROM _e;
SELECT is(pg_temp.alertas(true), 1::bigint, 'a mesma recusa não repete o alerta');
UPDATE public.alertas SET lido = true WHERE tipo = 'aviso_recusado';
SELECT public.eventos_reprocessar_entrada(a) FROM _e;
SELECT is(pg_temp.alertas(true), 1::bigint, 'nem depois de lido');

-- 3. O aviso passa a ser aceito -------------------------------------------------------------------------
UPDATE public.evento_inbox i SET dados = (SELECT o.dados FROM public.evento_inbox o, _e WHERE o.tipo = 'pagamento.solicitado' AND o.ids = i.ids AND o.evento_id <> _e.a LIMIT 1) FROM _e WHERE i.evento_id = _e.a;
SELECT public.eventos_reprocessar_entrada(a) FROM _e;
SELECT is((SELECT resolvido_em IS NOT NULL FROM public.evento_inbox_erros, _e WHERE evento_id = a), true, 'o aviso corrigido é aceito');
SELECT is(pg_temp.alertas() || ' de ' || pg_temp.alertas(true), '0 de 1', 'e o alerta fecha, sem sumir do histórico');

-- 4. Primeiro pedido recusado: a compra ainda não existe aqui -------------------------------------------
SELECT pg_temp.receber('pagamento.solicitado', pg_temp.oc('B'), jsonb_build_object('compra', jsonb_build_object('id', pg_temp.oc('B'), 'numero', 'B', 'valor_total', 1000), 'empresa_pagadora', jsonb_build_object('cnpj', '12.345.678/0001-99'),
  'parcelas', jsonb_build_array(jsonb_build_object('parcela', 1, 'valor', 1000, 'gatilho', 'entrada'))), now(), '{}', 'supply', b) FROM _e;
SELECT is(pg_temp.alertas() || ' ' || pg_temp.da_outra(), '1 0', 'vale a empresa pagadora do próprio aviso');
SELECT pg_temp.receber('pagamento.solicitado', pg_temp.oc('C'), jsonb_build_object('compra', jsonb_build_object('id', pg_temp.oc('C'), 'numero', 'C', 'valor_total', 1000),
  'favorecido', jsonb_build_object('tipo', 'fornecedor', 'cnpj', '11222333000181', 'razao_social', 'x'), 'parcelas', jsonb_build_array(jsonb_build_object('parcela', 1, 'valor', 1000, 'gatilho', 'entrada'))), now(), '{}', 'supply', c) FROM _e;
SELECT is(pg_temp.alertas() || ' ' || pg_temp.da_outra(), '2 1', 'sem empresa no aviso: todo o Financeiro recebe');

-- 5. Outros avisos ---------------------------------------------------------------------------------------
SELECT pg_temp.receber('ocorrencia.resolvida', pg_temp.oc('A'), '{"ocorrencia_id": "o1", "desfecho": "abatimento", "valor_abatimento": 10}', now(), '{}', 'supply', d) FROM _e;
SELECT matches(pg_temp.mensagem((SELECT d FROM _e)), '^Compra A: a solução da ocorrência, mandada por Compras, não foi aceita\. Motivo: ocorrencia\.resolvida sem a data da resolução\. Confira com Compras antes de pagar o saldo\.$', 'resolução recusada: diz para conferir com Compras');
SELECT is(pg_temp.alertas(), 3::bigint, 'cada aviso recusado tem o seu alerta');
SELECT pg_temp.receber('assunto.desconhecido', pg_temp.oc('A'), '{}', now(), '{}', 'supply');
SELECT is(pg_temp.alertas(), 3::bigint, 'aviso que não é de compra não gera este alerta');

-- 6. Chega outro aviso, corrigido, com outro código -----------------------------------------------------
SELECT pg_temp.receber('ocorrencia.resolvida', pg_temp.oc('A'), '{"ocorrencia_id": "outra", "desfecho": "reposicao", "resolvida_em": "2027-01-10T12:00:00Z"}', now(), '{}', 'supply');
SELECT is(pg_temp.alertas(), 3::bigint, 'solução aceita de outra ocorrência não fecha a recusa desta');
SELECT pg_temp.receber('ocorrencia.resolvida', pg_temp.oc('A'), '{"ocorrencia_id": "o1", "desfecho": "abatimento", "valor_abatimento": 10, "resolvida_em": "2027-01-10T12:00:00Z"}', now(), '{}', 'supply');
SELECT is(pg_temp.alertas(), 2::bigint, 'a solução corrigida desta ocorrência fecha');
SELECT pg_temp.pedido('B', 100);
SELECT is(pg_temp.alertas(), 1::bigint, 'o pedido corrigido da compra B fecha a recusa dela, e a da C continua');
SELECT pg_temp.pedido('D', 100), pg_temp.reenvia('D', 1200, gen_random_uuid());
SELECT public.eventos_reprocessar_entrada(i.evento_id) FROM public.evento_inbox i WHERE i.tipo = 'pagamento.solicitado' AND i.ids ->> 'supply_pedido_compra_id' = pg_temp.oc('D')::text AND i.dados #>> '{compra,valor_total}' = '1000';
SELECT is(pg_temp.alertas(), 2::bigint, 'reprocessar o pedido antigo, já aceito, não fecha a recusa que veio depois');

-- 7. A ordem de chegada não é a ordem dos fatos ----------------------------------------------------------
CREATE FUNCTION pg_temp.solucao(p_oc text, p_id text, p_min int, p_certa boolean) RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('ocorrencia.resolvida', pg_temp.oc($1), jsonb_strip_nulls(jsonb_build_object('ocorrencia_id', $2, 'desfecho', 'reposicao', 'resolvida_em', CASE WHEN $4 THEN '2027-01-10T12:00:00Z' END)), COALESCE(now() - interval '1 day' + make_interval(mins => $3), clock_timestamp()), '{}', 'supply') $$;
SELECT pg_temp.solucao('D', 'v1', 10, false), pg_temp.solucao('D', 'v1', 5, true);
SELECT is(pg_temp.alertas(), 3::bigint, 'a recusada é a mais nova; uma mais velha, aceita depois, não fecha o alerta');
SELECT pg_temp.solucao('D', 'v1', 20, true);
SELECT is(pg_temp.alertas(), 2::bigint, 'a mais nova de todas, aceita, fecha');
SELECT pg_temp.solucao('D', 'v1', 15, false);
SELECT is(pg_temp.alertas(), 2::bigint, 'recusada velha, que chega depois da certa: não abre alerta que ninguém fecharia');
SELECT pg_temp.solucao('D', 'v1', 30, false);
SELECT is(pg_temp.alertas(), 3::bigint, 'recusada mais nova que a certa: abre');
SELECT pg_temp.solucao('D', 'v2', 60 * 24 * 30, true), pg_temp.solucao('D', 'v2', NULL, false);
SELECT is(pg_temp.alertas(), 4::bigint, 'aviso aceito com a hora 30 dias à frente não cala a recusa de hoje');

-- 8. Falha no alerta não perde o registro da recusa -----------------------------------------------------
CREATE FUNCTION pg_temp.quebra() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'alerta fora do ar'; END $$;
CREATE TRIGGER quebra BEFORE INSERT ON public.alertas FOR EACH ROW EXECUTE FUNCTION pg_temp.quebra();
SELECT pg_temp.receber('ocorrencia.resolvida', pg_temp.oc('A'), '{"ocorrencia_id": "o2", "desfecho": "nenhum"}', now(), '{}', 'supply');
SELECT is((SELECT count(*)::int FROM public.evento_inbox_erros WHERE erro LIKE 'ocorrencia.resolvida com desfecho desconhecido%'), 1, 'o alerta falhou, e a recusa continua registrada');
DROP TRIGGER quebra ON public.alertas;
SELECT is(has_function_privilege('authenticated', 'private.avisa_recusa_de_compra()', 'EXECUTE'), false, 'ninguém chama a função pela API');

SELECT * FROM finish();
ROLLBACK;
