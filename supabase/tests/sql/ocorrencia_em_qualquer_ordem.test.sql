-- ============================================================
-- pgTAP: o valor devido da compra não depende da ordem em que os avisos chegam (migration 20261229190300)
--   psql "$DATABASE_URL" -f supabase/tests/sql/ocorrencia_em_qualquer_ordem.test.sql
-- Cada cenário tem os mesmos avisos, com a mesma hora, em 20 ordens de chegada: a certa, a inversa e 18 sorteadas.
-- O estado final tem de ser um só. Os cenários s1 a s5 são o gabarito combinado com o Supply.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(21);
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
CREATE FUNCTION pg_temp.saldo(p text) RETURNS text LANGUAGE sql AS $$
  SELECT k.liberacao_status || COALESCE(' ' || NULLIF(array_to_string(ARRAY(SELECT x FROM unnest(k.pendencias) x
           WHERE x IN ('ocorrencia_aberta', 'ocorrencia_sem_valor', 'aguarda_encerramento', 'triagem_parcial', 'triagem_repetida', 'recebimento_com_divergencia', 'quantidade_da_compra_nao_informada', 'compra_incompleta')), ','), ''), '')
    FROM public.pagamento_solicitado_parcelas k WHERE k.supply_pedido_compra_id = pg_temp.oc($1) AND k.parcela = 2 $$;


CREATE FUNCTION pg_temp.valor(p text, p_parcela int DEFAULT 2) RETURNS text LANGUAGE sql AS $$
  SELECT c.valor::numeric(12,2) || ' ' || c.status FROM public.pagamento_solicitado_parcelas k JOIN public.contas_pagar c ON c.id = k.conta_pagar_id
   WHERE k.supply_pedido_compra_id = pg_temp.oc($1) AND k.parcela = $2 $$;
CREATE FUNCTION pg_temp.conta(p text, p_parcela int DEFAULT 1) RETURNS uuid LANGUAGE sql AS $$
  SELECT conta_pagar_id FROM public.pagamento_solicitado_parcelas WHERE supply_pedido_compra_id = pg_temp.oc(p) AND parcela = p_parcela $$;
CREATE FUNCTION pg_temp.grava(p_sql text, OUT r text) LANGUAGE plpgsql AS $$ BEGIN EXECUTE p_sql; r := 'ok'; EXCEPTION WHEN OTHERS THEN r := SQLERRM; END $$;
CREATE FUNCTION pg_temp.sai(p text, p_total numeric) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.grava(format('UPDATE public.contas_pagar SET valor_pago = %s, status = CASE WHEN %s >= valor THEN ''pago'' ELSE ''parcial'' END WHERE id = %L', p_total, p_total, pg_temp.conta(p))) $$;
CREATE FUNCTION pg_temp.ajuste(p text) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws(' ', valor_abatido::numeric(12, 2), valor_a_pagar::numeric(12, 2), valor_a_recuperar::numeric(12, 2)) FROM public.compras_ajustes WHERE supply_pedido_compra_id = pg_temp.oc($1) $$;

CREATE TEMP TABLE _av (cenario text, n int, tipo text, minuto int, dados jsonb, PRIMARY KEY (cenario, n));
CREATE TEMP TABLE _sinal (oc text, r text);
CREATE TEMP TABLE _res (cenario text, ordem int[], estado text);
CREATE FUNCTION pg_temp.manda_av(p text, a _av) RETURNS void LANGUAGE plpgsql AS $$
DECLARE o uuid := pg_temp.oc(p); BEGIN
  IF a.tipo = 'pagamento.solicitado' THEN PERFORM pg_temp.pedido(p, 100, COALESCE(a.dados ->> 'gatilho', 'triagem_aprovada')); IF a.dados ? 'sinal_pago' THEN INSERT INTO _sinal VALUES (p, pg_temp.sai(p, 500)); END IF; RETURN; END IF;
  PERFORM pg_temp.receber(a.tipo, o,
    replace(a.dados::text, '@', p)::jsonb || CASE WHEN a.tipo = 'ocorrencia.resolvida' THEN jsonb_build_object('resolvida_em', now() + make_interval(mins => a.minuto)) ELSE '{}' END,
    now() + make_interval(mins => a.minuto), '{}', CASE WHEN a.tipo IN ('triagem.ok', 'ocorrencia.aberta') THEN 'estoki' ELSE 'supply' END);
END $$;
CREATE FUNCTION pg_temp.estado(p text) RETURNS text LANGUAGE sql AS $$
  SELECT concat_ws(' | ', pg_temp.saldo(p), 'P1 ' || pg_temp.valor(p, 1), 'P2 ' || pg_temp.valor(p, 2), 'ajuste ' || COALESCE(pg_temp.ajuste(p), '-'),
    'erros ' || (SELECT count(*) FROM public.evento_inbox_erros e JOIN public.evento_inbox i USING (evento_id) WHERE e.resolvido_em IS NULL AND i.ids ->> 'supply_pedido_compra_id' = pg_temp.oc(p)::text)) $$;
CREATE FUNCTION pg_temp.roda(p_cen text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE r record; a _av; k int := 0; v_oc text; x int; BEGIN
  FOR r IN WITH RECURSIVE t(ord) AS (SELECT ARRAY[]::int[] UNION ALL SELECT t.ord || v.n FROM t JOIN _av v ON v.cenario = p_cen AND v.n <> ALL (t.ord))
           SELECT ord FROM t WHERE cardinality(ord) = (SELECT count(*) FROM _av WHERE cenario = p_cen)
            ORDER BY ord <> (SELECT array_agg(n ORDER BY n) FROM _av WHERE cenario = p_cen), ord <> (SELECT array_agg(n ORDER BY n DESC) FROM _av WHERE cenario = p_cen), md5(ord::text) LIMIT 20 LOOP
    k := k + 1; v_oc := p_cen || '-' || k;
    BEGIN   -- cada ordem se desfaz: a próxima começa do mesmo ponto
      FOREACH x IN ARRAY r.ord LOOP SELECT * INTO a FROM _av WHERE cenario = p_cen AND n = x; PERFORM pg_temp.manda_av(v_oc, a); END LOOP;
      RAISE EXCEPTION USING ERRCODE = 'ZZ001', MESSAGE = pg_temp.estado(v_oc) || COALESCE((SELECT ' | sinal ' || z.r FROM _sinal z WHERE z.oc = v_oc), '');
    EXCEPTION WHEN SQLSTATE 'ZZ001' THEN INSERT INTO _res VALUES (p_cen, r.ord, SQLERRM); END;
  END LOOP; END $$;

-- 100 peças a R$ 10: P1 = 500 na entrada, P2 = 500 no saldo.
INSERT INTO _av VALUES
('aprova', 1, 'pagamento.solicitado', 0, '{}'),
('aprova', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"parcial","quantidade_recebida":100,"quantidade_aprovada":90,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('aprova', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":10,"motivo":"defeito"}'),
('aprova', 4, 'triagem.ok', 3, '{"estoki_triagem_id":"@t2","estoki_lote_id":"@L","triagem_origem_id":"@t1","liberacao":"total","quantidade_recebida":10,"quantidade_aprovada":10,"aprovado_em":"2026-12-28T11:00:00Z"}'),
('aprova', 5, 'ocorrencia.resolvida', 4, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50}'),
('duas', 1, 'pagamento.solicitado', 0, '{}'),
('duas', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"total","quantidade_recebida":100,"quantidade_aprovada":100,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('duas', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":10,"motivo":"defeito"}'),
('duas', 4, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o2","quantidade_divergente":5,"motivo":"cor"}'),
('duas', 5, 'ocorrencia.resolvida', 3, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50}'),
('duas', 6, 'ocorrencia.resolvida', 4, '{"ocorrencia_id":"@o2","desfecho":"abatimento","valor_abatimento":30}'),
('falta', 1, 'pagamento.solicitado', 0, '{}'),
('falta', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"parcial","quantidade_recebida":95,"quantidade_aprovada":95,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('falta', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":5,"motivo":"falta"}'),
('falta', 4, 'ocorrencia.resolvida', 3, '{"ocorrencia_id":"@o1","desfecho":"aceito_sem_ajuste"}'),
('falta', 5, 'compra.encerrada', 4, '{"quantidade_total":100,"quantidade_final":95,"motivo":"fornecedor sem estoque","preco_unitario":10}'),
('devolvida', 1, 'pagamento.solicitado', 0, '{}'),
('devolvida', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"parcial","quantidade_recebida":95,"quantidade_aprovada":95,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('devolvida', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":5,"motivo":"falta"}'),
('devolvida', 4, 'ocorrencia.resolvida', 3, '{"ocorrencia_id":"@o1","desfecho":"devolucao"}'),
('devolvida', 5, 'compra.encerrada', 4, '{"quantidade_total":100,"quantidade_final":95,"motivo":"fornecedor sem estoque","preco_unitario":10}'),
('encerrada', 1, 'pagamento.solicitado', 0, '{}'),
('encerrada', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"parcial","quantidade_recebida":95,"quantidade_aprovada":95,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('encerrada', 3, 'compra.encerrada', 2, '{"quantidade_total":100,"quantidade_final":95,"motivo":"fornecedor sem estoque","preco_unitario":10}'),
('encerrada', 4, 'ocorrencia.aberta', 3, '{"ocorrencia_id":"@o1","quantidade_divergente":10,"motivo":"defeito"}'),
('encerrada', 5, 'ocorrencia.resolvida', 4, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50}'),
('trocado', 1, 'pagamento.solicitado', 0, '{}'),
('trocado', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"total","quantidade_recebida":100,"quantidade_aprovada":100,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('trocado', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":10,"motivo":"defeito"}'),
('trocado', 4, 'ocorrencia.resolvida', 3, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":100}'),
('trocado', 5, 'ocorrencia.resolvida', 4, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":30}'),
('reaberta', 1, 'pagamento.solicitado', 0, '{}'),
('reaberta', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"total","quantidade_recebida":100,"quantidade_aprovada":100,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('reaberta', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":10,"motivo":"defeito"}'),
('reaberta', 4, 'ocorrencia.resolvida', 3, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":100}'),
('reaberta', 5, 'ocorrencia.aberta', 4, '{"ocorrencia_id":"@o1","quantidade_divergente":3,"motivo":"defeito"}'),
('s1', 1, 'pagamento.solicitado', 0, '{"sinal_pago":true}'),
('s1', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"parcial","quantidade_recebida":95,"quantidade_aprovada":85,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('s1', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":10,"motivo":"defeito"}'),
('s1', 4, 'triagem.ok', 3, '{"estoki_triagem_id":"@t2","estoki_lote_id":"@L","triagem_origem_id":"@t1","liberacao":"total","quantidade_recebida":10,"quantidade_aprovada":10,"aprovado_em":"2026-12-28T11:00:00Z"}'),
('s1', 5, 'compra.encerrada', 4, '{"quantidade_total":100,"quantidade_final":95,"motivo":"faltaram 5","preco_unitario":10}'),
('s1', 6, 'ocorrencia.resolvida', 5, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50}'),
('s2', 1, 'pagamento.solicitado', 0, '{"sinal_pago":true}'),
('s2', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"parcial","quantidade_recebida":100,"quantidade_aprovada":80,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('s2', 3, 'triagem.ok', 3, '{"estoki_triagem_id":"@t2","estoki_lote_id":"@L","triagem_origem_id":"@t1","liberacao":"total","quantidade_recebida":10,"quantidade_aprovada":10,"aprovado_em":"2026-12-28T11:00:00Z"}'),
('s2', 4, 'compra.encerrada', 4, '{"quantidade_total":100,"quantidade_final":90,"motivo":"10 devolvidas","preco_unitario":10}'),
('s2', 5, 'ocorrencia.resolvida', 5, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50}'),
('s2', 6, 'ocorrencia.resolvida', 5, '{"ocorrencia_id":"@o2","desfecho":"abatimento","valor_abatimento":0}'),
('s2b', 1, 'pagamento.solicitado', 0, '{"sinal_pago":true}'),
('s2b', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"parcial","quantidade_recebida":100,"quantidade_aprovada":90,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('s2b', 3, 'compra.encerrada', 4, '{"quantidade_total":100,"quantidade_final":90,"motivo":"10 devolvidas","preco_unitario":10}'),
('s2b', 4, 'ocorrencia.resolvida', 5, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50}'),
('s2b', 5, 'ocorrencia.resolvida', 5, '{"ocorrencia_id":"@o2","desfecho":"abatimento","valor_abatimento":30}'),
('s3', 1, 'pagamento.solicitado', 0, '{"sinal_pago":true}'),
('s3', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"parcial","quantidade_recebida":90,"quantidade_aprovada":90,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('s3', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":10,"motivo":"falta"}'),
('s3', 4, 'ocorrencia.resolvida', 3, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":100}'),
('s3', 5, 'compra.encerrada', 4, '{"quantidade_total":100,"quantidade_final":90,"motivo":"faltaram 10","preco_unitario":10}'),
('s3', 6, 'ocorrencia.resolvida', 5, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":0}'),
('s4', 1, 'pagamento.solicitado', 0, '{"sinal_pago":true}'),
('s4', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"parcial","quantidade_recebida":100,"quantidade_aprovada":90,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('s4', 3, 'compra.encerrada', 2, '{"quantidade_total":100,"quantidade_final":90,"motivo":"10 reprovadas","preco_unitario":10}'),
('s4', 4, 'ocorrencia.aberta', 3, '{"ocorrencia_id":"@o1","quantidade_divergente":10,"motivo":"defeito"}'),
('s4', 5, 'ocorrencia.resolvida', 4, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":0}'),
('s5', 1, 'pagamento.solicitado', 0, '{"sinal_pago":true}'),
('s5', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"total","quantidade_recebida":100,"quantidade_aprovada":100,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('s5', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":10,"motivo":"defeito"}'),
('s5', 4, 'ocorrencia.resolvida', 3, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50,"quantidade_considerada":10}'),
('s5', 5, 'ocorrencia.aberta', 4, '{"ocorrencia_id":"@o1","quantidade_divergente":0,"motivo":"reposicao_aprovada"}'),
('s5', 6, 'ocorrencia.resolvida', 5, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50,"quantidade_considerada":0}'),
('c1', 1, 'pagamento.solicitado', 0, '{}'),
('c1', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"total","quantidade_recebida":100,"quantidade_aprovada":100,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('c1', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":5,"motivo":"defeito"}'),
('c1', 4, 'ocorrencia.aberta', 3, '{"ocorrencia_id":"@o1","quantidade_divergente":8,"motivo":"defeito"}'),
('c1', 5, 'ocorrencia.resolvida', 4, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50,"quantidade_considerada":5}'),
('c2', 1, 'pagamento.solicitado', 0, '{}'),
('c2', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"total","quantidade_recebida":100,"quantidade_aprovada":100,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('c2', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":5,"motivo":"defeito"}'),
('c2', 4, 'ocorrencia.aberta', 3, '{"ocorrencia_id":"@o1","quantidade_divergente":8,"motivo":"defeito"}'),
('c2', 5, 'ocorrencia.resolvida', 4, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":80,"quantidade_considerada":8}'),
('c3', 1, 'pagamento.solicitado', 0, '{}'),
('c3', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"total","quantidade_recebida":100,"quantidade_aprovada":100,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('c3', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":5,"motivo":"defeito"}'),
('c3', 4, 'ocorrencia.aberta', 3, '{"ocorrencia_id":"@o1","quantidade_divergente":8,"motivo":"defeito"}'),
('c3', 5, 'ocorrencia.resolvida', 4, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50,"quantidade_considerada":5}'),
('c3', 6, 'ocorrencia.resolvida', 5, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":80,"quantidade_considerada":8}'),
('c5', 1, 'pagamento.solicitado', 0, '{}'),
('c5', 2, 'triagem.ok', 1, '{"estoki_triagem_id":"@t1","estoki_lote_id":"@L","liberacao":"total","quantidade_recebida":100,"quantidade_aprovada":100,"aprovado_em":"2026-12-28T10:00:00Z"}'),
('c5', 3, 'ocorrencia.aberta', 2, '{"ocorrencia_id":"@o1","quantidade_divergente":null,"motivo":"defeito"}'),
('c5', 4, 'ocorrencia.resolvida', 3, '{"ocorrencia_id":"@o1","desfecho":"abatimento","valor_abatimento":50,"quantidade_considerada":null}');
CREATE FUNCTION pg_temp.ordens(p text) RETURNS text LANGUAGE plpgsql AS $$ BEGIN
  PERFORM pg_temp.roda(p);
  RETURN (SELECT string_agg(DISTINCT estado, ' // ') FROM _res WHERE cenario = p); END $$;

SELECT is(pg_temp.ordens('aprova'), 'liberada | P1 500.00 pendente | P2 450.00 pendente | ajuste 50.00 950.00 0.00 | erros 0', 'o Estoque aprova antes ou depois do desconto: R$ 950');
SELECT is(pg_temp.ordens('duas'), 'liberada | P1 500.00 pendente | P2 420.00 pendente | ajuste 80.00 920.00 0.00 | erros 0', 'duas ocorrências no mesmo lote: os dois descontos, uma vez cada');
SELECT is(pg_temp.ordens('falta'), 'liberada | P1 500.00 pendente | P2 450.00 pendente | ajuste 0.00 950.00 0.00 | erros 0', 'peça que faltou sai pelo encerramento');
SELECT is(pg_temp.ordens('devolvida'), 'liberada | P1 500.00 pendente | P2 450.00 pendente | ajuste 0.00 950.00 0.00 | erros 0', 'devolução sem valor espera o encerramento e sai por ele');
SELECT is(pg_temp.ordens('encerrada'), 'liberada | P1 500.00 pendente | P2 400.00 pendente | ajuste 50.00 900.00 0.00 | erros 0', 'ocorrência depois de encerrar: soma o desconto ao que faltou');
SELECT is(pg_temp.ordens('trocado'), 'liberada | P1 500.00 pendente | P2 470.00 pendente | ajuste 30.00 970.00 0.00 | erros 0', 'desconto corrigido: vale o mais novo, mesmo que chegue antes');
SELECT is(pg_temp.ordens('reaberta'), 'aguardando_gatilho ocorrencia_aberta | P1 500.00 pendente | P2 400.00 pendente | ajuste 100.00 900.00 0.00 | erros 0', 'reaberta: segura');
SELECT is(pg_temp.ordens('s1'), 'liberada | P1 500.00 pago | P2 400.00 pendente | ajuste 50.00 900.00 0.00 | erros 0 | sinal ok', 'sinal pago, 5 faltaram e 10 com desconto: R$ 900');
SELECT is(pg_temp.ordens('s2'), 'liberada | P1 500.00 pago | P2 350.00 pendente | ajuste 50.00 850.00 0.00 | erros 0 | sinal ok', 'sinal pago, duas ocorrências e uma só aprovada: R$ 850');
SELECT is(pg_temp.ordens('s2b'), 'liberada | P1 500.00 pago | P2 320.00 pendente | ajuste 80.00 820.00 0.00 | erros 0 | sinal ok', 'sem saber de qual é a aprovação, os dois descontos ficam: R$ 820');
SELECT is(pg_temp.ordens('s3'), 'liberada | P1 500.00 pago | P2 400.00 pendente | ajuste 0.00 900.00 0.00 | erros 0 | sinal ok', 'desconto de peça que faltou é zerado depois: R$ 900');
SELECT is(pg_temp.ordens('s4'), 'liberada | P1 500.00 pago | P2 400.00 pendente | ajuste 0.00 900.00 0.00 | erros 0 | sinal ok', 'ocorrência depois de encerrar, sem peça aprovada: R$ 900');
SELECT is(pg_temp.ordens('s5'), 'liberada | P1 500.00 pago | P2 450.00 pendente | ajuste 50.00 950.00 0.00 | erros 0 | sinal ok', 'reaberta com zero e mantida por Compras: R$ 950');
SELECT is(pg_temp.ordens('c1'), 'aguardando_gatilho ocorrencia_aberta | P1 500.00 pendente | P2 450.00 pendente | ajuste 50.00 950.00 0.00 | erros 0', 'o Estoque corrigiu de 5 para 8 e Compras decidiu olhando 5: segura');
SELECT is(pg_temp.ordens('c2'), 'liberada | P1 500.00 pendente | P2 420.00 pendente | ajuste 80.00 920.00 0.00 | erros 0', 'decidiu olhando 8: solta');
SELECT is(pg_temp.ordens('c3'), 'liberada | P1 500.00 pendente | P2 420.00 pendente | ajuste 80.00 920.00 0.00 | erros 0', 'decidiu de novo olhando 8: solta com o desconto novo');
SELECT is(pg_temp.ordens('c5'), 'liberada | P1 500.00 pendente | P2 450.00 pendente | ajuste 50.00 950.00 0.00 | erros 0', 'quantidade desconhecida dos dois lados: solta');

-- Resolução que não diz a quantidade considerada: decide a ordem de chegada ------------------------------------------------
CREATE FUNCTION pg_temp.chega(p text, p_ordem int[]) RETURNS text LANGUAGE plpgsql AS $$ DECLARE x int; a _av; BEGIN
  FOREACH x IN ARRAY p_ordem LOOP
    SELECT * INTO a FROM _av WHERE cenario = 'c3' AND n = x;
    a.dados := a.dados - 'quantidade_considerada'; PERFORM pg_temp.manda_av(p, a); END LOOP;
  RETURN pg_temp.saldo(p); END $$;
SELECT is(pg_temp.chega('n1', '{1,2,3,5,4}'), 'aguardando_gatilho ocorrencia_aberta', 'a correção de 5 para 8 chega depois da decisão: segura');
SELECT is(pg_temp.chega('n1', '{6}'), 'liberada', 'até vir a decisão nova');
SELECT is(pg_temp.chega('n2', '{1,2,5,3}'), 'liberada', 'uma abertura só, atrasada, não segura');
SELECT is(pg_temp.chega('n3', '{1,2,4,5,3}'), 'liberada', 'nem a mais velha que chega depois da mais nova');

SELECT * FROM finish();
ROLLBACK;
