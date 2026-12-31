-- ============================================================
-- pgTAP: a recusa de um aviso de Compras volta para o Supply (migration 20270101100000)
--   psql "$DATABASE_URL" -f supabase/tests/sql/recusa_chega_ao_supply.test.sql
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(32);
-- Numa transação só, `now()` não anda: a hora de chegada precisa andar.
ALTER TABLE public.evento_inbox ALTER COLUMN recebido_em SET DEFAULT clock_timestamp();
INSERT INTO public.evento_destinos (nome, url, tipos, segredo_env, ativo) VALUES ('supply', 'https://supply.invalid/x', '{compra.aviso_recusado}', 'PROMO_EVENTOS_SUPPLY', true)
ON CONFLICT (nome) DO UPDATE SET ativo = true, tipos = '{pagamento.efetuado,compra.aviso_recusado}';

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
CREATE FUNCTION pg_temp.avisos(p_evento uuid) RETURNS text LANGUAGE sql AS $$
  SELECT COALESCE(string_agg(concat_ws(' ', o.dados ->> 'revisao', o.dados ->> 'motivo', CASE WHEN o.dados ? 'resolvido_em' THEN 'resolvido' END, CASE WHEN o.dados ? 'resolvido_por_aviso_id' THEN 'por outro' END), '; ' ORDER BY (o.dados ->> 'revisao')::int), 'nada')
    FROM public.outbox o WHERE o.tipo = 'compra.aviso_recusado' AND o.dados ->> 'aviso_id' = $1::text $$;
CREATE FUNCTION pg_temp.ultimo(p_evento uuid) RETURNS public.outbox LANGUAGE sql AS $$
  SELECT o FROM public.outbox o WHERE o.tipo = 'compra.aviso_recusado' AND o.dados ->> 'aviso_id' = $1::text ORDER BY (o.dados ->> 'revisao')::int DESC LIMIT 1 $$;
CREATE FUNCTION pg_temp.troca(p_evento uuid, p_caminho text[], p_valor jsonb) RETURNS void LANGUAGE sql AS $$ UPDATE public.evento_inbox SET dados = jsonb_set(dados, $2, $3) WHERE evento_id = $1 $$;
CREATE TEMP TABLE _e AS SELECT gen_random_uuid() AS a, gen_random_uuid() AS b, gen_random_uuid() AS c, gen_random_uuid() AS d, gen_random_uuid() AS e;
GRANT SELECT ON _e TO PUBLIC;
CREATE FUNCTION pg_temp.reenvia(p text, p_total numeric, p_evento uuid) RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('pagamento.solicitado', pg_temp.oc($1), jsonb_set(jsonb_set(jsonb_set(i.dados, '{compra,valor_total}', to_jsonb($2)), '{parcelas,0,valor}', to_jsonb($2 / 2)), '{parcelas,1,valor}', to_jsonb($2 / 2)), now(), '{}', 'supply', $3)
    FROM public.evento_inbox i WHERE i.tipo = 'pagamento.solicitado' AND i.ids ->> 'supply_pedido_compra_id' = pg_temp.oc($1)::text ORDER BY i.recebido_em LIMIT 1 $$;

-- 1. Uma recusa, uma publicação --------------------------------------------------------------------------
SELECT pg_temp.pedido('A', 100), pg_temp.reenvia('A', 1200, a) FROM _e;
SELECT is(pg_temp.avisos(a), '1 ja_registrado_diferente', 'recusou: um aviso, revisão 1') FROM _e;
SELECT is((pg_temp.ultimo(a)).ids, jsonb_build_object('supply_pedido_compra_id', pg_temp.oc('A')::text), 'com a compra') FROM _e;
SELECT is((pg_temp.ultimo(a)).chave_unica, 'aviso:' || a || ':recusa:1', 'e a chave do contrato') FROM _e;
SELECT is((pg_temp.ultimo(a)).dados ->> 'texto', 'O Financeiro já tem um pedido de pagamento desta compra com outros valores. Cancele o pedido e faça de novo.', 'a frase é fixa, sem o texto do erro') FROM _e;
SELECT is((SELECT count(*)::int FROM public.outbox_entregas x, _e WHERE x.destino = 'supply' AND x.evento_id = (pg_temp.ultimo(a)).evento_id), 1, 'e vai para o Supply');
SELECT public.eventos_reprocessar_entrada(a) FROM _e;
SELECT is(pg_temp.avisos(a), '1 ja_registrado_diferente', 'a mesma recusa de novo não publica nada') FROM _e;

-- 2. Muda o motivo, volta ao primeiro, e se resolve -------------------------------------------------------
SELECT pg_temp.troca(a, '{prioridade}', '"nunca"') FROM _e; SELECT public.eventos_reprocessar_entrada(a) FROM _e;
SELECT is(pg_temp.avisos(a), '1 ja_registrado_diferente; 2 prioridade_invalida', 'outro motivo: revisão 2') FROM _e;
SELECT pg_temp.troca(a, '{prioridade}', '"diaria"') FROM _e; SELECT public.eventos_reprocessar_entrada(a) FROM _e;
SELECT is(pg_temp.avisos(a), '1 ja_registrado_diferente; 2 prioridade_invalida; 3 ja_registrado_diferente', 'o primeiro motivo de novo: revisão 3') FROM _e;
SELECT pg_temp.troca(a, '{compra,valor_total}', '1000'), pg_temp.troca(a, '{parcelas,0,valor}', '500'), pg_temp.troca(a, '{parcelas,1,valor}', '500') FROM _e; SELECT public.eventos_reprocessar_entrada(a) FROM _e;
SELECT is(pg_temp.avisos(a), '1 ja_registrado_diferente; 2 prioridade_invalida; 3 ja_registrado_diferente; 4 ja_registrado_diferente resolvido', 'aceito: revisão 4, resolvido, com o motivo que se resolveu') FROM _e;

-- 3. Compras manda outro aviso, certo --------------------------------------------------------------------
SELECT pg_temp.receber('ocorrencia.resolvida', pg_temp.oc('A'), '{"ocorrencia_id": "o1", "desfecho": "abatimento", "valor_abatimento": 10}', now(), '{}', 'supply', b) FROM _e;
SELECT is(pg_temp.avisos(b), '1 dados_incompletos', 'solução sem data') FROM _e;
SELECT is((pg_temp.ultimo(b)).ids ->> 'ocorrencia_id', 'o1', 'leva a ocorrência') FROM _e;
SELECT pg_temp.receber('ocorrencia.resolvida', pg_temp.oc('A'), '{"ocorrencia_id": "o1", "desfecho": "abatimento", "valor_abatimento": 10, "resolvida_em": "2027-01-10T12:00:00Z"}', now(), '{}', 'supply', c) FROM _e;
SELECT is(pg_temp.avisos(b), '1 dados_incompletos; 2 dados_incompletos resolvido por outro', 'o aviso novo, certo, resolve o antigo') FROM _e;
SELECT is((pg_temp.ultimo(b)).dados ->> 'resolvido_por_aviso_id', c::text, 'e diz qual foi') FROM _e;
SELECT is(pg_temp.avisos(c), 'nada', 'o aviso certo não publica recusa') FROM _e;

-- 4. O que não é do Supply, ou não tem compra ------------------------------------------------------------
SELECT pg_temp.receber('ocorrencia.aberta', pg_temp.oc('A'), '{"motivo": "x"}', now(), '{}', 'estoki', d) FROM _e;
SELECT is(pg_temp.avisos(d), 'nada', 'recusa de aviso do Estoki não vai ao Supply') FROM _e;
SELECT public.eventos_receber(e, 'pagamento.solicitado', 'supply', now(), '{}', '{}') FROM _e;
SELECT is(pg_temp.avisos(e) || ' ' || (SELECT count(*) FROM public.evento_inbox_erros x WHERE x.evento_id = e AND x.resolvido_em IS NULL), 'nada 1', 'sem a compra: fica registrada só aqui') FROM _e;

-- 4b. A ordem de chegada não é a ordem dos fatos ----------------------------------------------------------
CREATE TEMP TABLE _o AS SELECT gen_random_uuid() AS errada, gen_random_uuid() AS velha; GRANT SELECT ON _o TO PUBLIC;
CREATE FUNCTION pg_temp.solucao(p_min int, p_certa boolean, p_evento uuid DEFAULT gen_random_uuid()) RETURNS boolean LANGUAGE sql AS $$
  SELECT pg_temp.receber('ocorrencia.resolvida', pg_temp.oc('A'), jsonb_strip_nulls(jsonb_build_object('ocorrencia_id', 'v1', 'desfecho', 'reposicao', 'resolvida_em', CASE WHEN $2 THEN '2027-01-10T12:00:00Z' END)), now() - interval '1 day' + make_interval(mins => $1), '{}', 'supply', $3) $$;
SELECT pg_temp.solucao(10, false, errada), pg_temp.solucao(5, true) FROM _o;
SELECT is(pg_temp.avisos(errada), '1 dados_incompletos', 'uma mais velha, aceita depois, não resolve a recusa da mais nova') FROM _o;
SELECT pg_temp.solucao(20, true);
SELECT is(pg_temp.avisos(errada), '1 dados_incompletos; 2 dados_incompletos resolvido por outro', 'a mais nova de todas resolve') FROM _o;
SELECT pg_temp.solucao(15, false, velha) FROM _o;
SELECT is(pg_temp.avisos(velha), 'nada', 'recusada velha, que chega depois da certa, não vai ao Supply') FROM _o;

-- 5. Todos os textos de erro têm código ------------------------------------------------------------------
SELECT is(private.motivo_da_recusa(erro), codigo, codigo || ': ' || left(erro, 60)) FROM (VALUES
  ('compra.encerrada de origem não aceita: x', 'origem_nao_aceita'), ('OC 1: parcelas somam 900 e a compra vale 1000', 'parcelas_nao_somam_o_total'),
  ('OC 1: empresa pagadora com CNPJ 1 não está cadastrada no Finance', 'empresa_pagadora_desconhecida'), ('DUPLICIDADE_DETECTADA: Já existe a conta "Aluguel"', 'conta_duplicada'),
  ('compra.encerrada: quantidade_total e quantidade_final inválidas (1 de 2)', 'quantidade_invalida'), ('compra.encerrada: os itens não fecham com 1 de 2', 'itens_nao_fecham'), ('compra.encerrada sem motivo', 'sem_motivo'),
  ('compra.encerrada fala de 90 peças, e o pedido de pagamento desta compra, de 100', 'quantidade_diferente_do_pagamento'), ('compra.encerrada com preço maior que o do pedido de pagamento já registrado', 'preco_maior_que_o_pedido'),
  ('compra já encerrada com 1 de 2; chegou outro encerramento com 2 de 2', 'ja_encerrada_diferente'), ('null value in column "x" violates not-null constraint', 'erro_interno')) v(erro, codigo);
SELECT is((SELECT string_agg(m[1], ' / ') FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace, LATERAL regexp_matches(p.prosrc, $re$raise exception\s+'((?:[^']|'')*)'$re$, 'gi') m
            WHERE n.nspname = 'private' AND p.proname IN ('processar_pagamento_solicitado', 'encerrar_compra', 'processa_ocorrencia')
              AND private.motivo_da_recusa(replace(replace(m[1], 'OC %', 'OC 1'), '% sem a compra', 'ocorrencia.resolvida sem a compra')) = 'erro_interno'), NULL, 'nenhuma recusa escrita nas funções de compra fica sem código');
SELECT is((SELECT count(*)::int FROM unnest(ARRAY['origem_nao_aceita', 'dados_incompletos', 'erro_interno', 'prioridade_invalida', 'parcelas_invalidas', 'parcelas_nao_somam_o_total', 'empresa_pagadora_desconhecida', 'ja_registrado_diferente', 'conta_duplicada', 'quantidade_invalida', 'itens_nao_fecham', 'sem_motivo', 'quantidade_diferente_do_pagamento', 'preco_maior_que_o_pedido', 'ja_encerrada_diferente', 'desfecho_desconhecido', 'desconto_invalido']) c
            WHERE length(private.texto_da_recusa(c)) BETWEEN 20 AND 300 AND (c = 'erro_interno' OR private.texto_da_recusa(c) <> private.texto_da_recusa('erro_interno'))), 17, 'os 17 códigos têm frase própria');

SELECT * FROM finish();
ROLLBACK;
