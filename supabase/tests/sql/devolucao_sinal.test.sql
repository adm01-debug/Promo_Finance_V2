-- pgTAP: cancelamento com sinal pago devolve tudo, com trilha (migration 20261228100000).
-- Postgres descartável, dentro de BEGIN/ROLLBACK:
--   psql "$DATABASE_URL" -f supabase/tests/sql/devolucao_sinal.test.sql
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
-- O replay local não concede o que a Supabase concede por padrão.
GRANT USAGE ON SCHEMA public TO authenticated;
SELECT plan(30);
-- Aqui a mesma pessoa pede e paga; a regra que proíbe isso tem teste próprio (assinatura_dupla_na_ausencia).
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga() RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$ SELECT false $$;

CREATE TEMP TABLE _fx AS SELECT
  gen_random_uuid() AS fin, gen_random_uuid() AS coord, gen_random_uuid() AS analista,
  gen_random_uuid() AS leitor, gen_random_uuid() AS estranho,
  gen_random_uuid() AS empresa, gen_random_uuid() AS outra,
  gen_random_uuid() AS sinal, gen_random_uuid() AS parcial, gen_random_uuid() AS aberto,
  gen_random_uuid() AS outro_pedido, gen_random_uuid() AS nao_pago, gen_random_uuid() AS avulso;
GRANT SELECT ON _fx TO authenticated;
CREATE TEMP TABLE _r (n text PRIMARY KEY, j jsonb);
GRANT ALL ON _r TO authenticated;

-- Cada passo roda com o papel que a API usa, com a RLS e as permissões valendo:
-- como(pessoa) = `authenticated`; como_servico() = `service_role`. dono() volta ao
-- superusuário, só para montar e conferir o cenário.
CREATE FUNCTION pg_temp.como(p uuid) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', p::text, true),
         set_config('request.jwt.claim.role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true),
         set_config('role', 'authenticated', true);
$$;
CREATE FUNCTION pg_temp.como_servico() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claim.sub', '', true),
         set_config('request.jwt.claim.role', 'service_role', true),
         set_config('request.jwt.claims', '{"role":"service_role"}', true),
         set_config('role', 'service_role', true);
$$;
CREATE FUNCTION pg_temp.dono() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('role', 'none', true), set_config('request.jwt.claim.sub', '', true),
         set_config('request.jwt.claim.role', '', true), set_config('request.jwt.claims', '', true);
$$;

INSERT INTO auth.users (id, email)
SELECT u, u::text || '@teste.invalid' FROM _fx, LATERAL (VALUES (fin), (coord), (analista), (leitor), (estranho)) v(u);
INSERT INTO public.empresas (id, user_id, razao_social, cnpj)
SELECT empresa, fin, '_t Promo', '12345678000199' FROM _fx
UNION ALL SELECT outra, estranho, '_t Outra', '98765432000199' FROM _fx;
INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
SELECT u, empresa, r::public.app_role, true
  FROM _fx, LATERAL (VALUES (fin, 'financeiro'), (coord, 'financeiro'), (analista, 'financeiro'), (leitor, 'visualizador')) v(u, r)
UNION ALL SELECT estranho, outra, 'financeiro', true FROM _fx;
INSERT INTO public.user_roles (user_id, role)
SELECT u, 'financeiro' FROM _fx, LATERAL (VALUES (fin), (coord), (analista), (estranho)) v(u)
ON CONFLICT DO NOTHING;
-- O papel novo é vinculado sozinho à empresa padrão; aqui o estranho só vale na outra.
UPDATE public.user_empresas SET ativo = false
 WHERE user_id = (SELECT estranho FROM _fx) AND empresa_id = (SELECT empresa FROM _fx);
-- Em produção a coluna é jsonb; o replay a cria como text[].
DO $$ BEGIN
  IF (SELECT data_type FROM information_schema.columns WHERE table_schema = 'public'
       AND table_name = 'configuracoes_duplicidade' AND column_name = 'campos_validacao') = 'ARRAY' THEN
    ALTER TABLE public.configuracoes_duplicidade ALTER COLUMN campos_validacao DROP DEFAULT;
    ALTER TABLE public.configuracoes_duplicidade
      ALTER COLUMN campos_validacao TYPE jsonb USING to_jsonb(campos_validacao);
  END IF;
END $$;
-- Devolução é para o cliente: o bloqueio de fornecedor sem cadastro não a alcança.
INSERT INTO public.exigencia_fornecedor_registro (tipo, ligado) VALUES ('bloqueio', true);
INSERT INTO public.papeis_alcada_pagamento (user_id, papel)
SELECT coord, 'diretora_financeira' FROM _fx UNION ALL SELECT analista, 'analista_financeiro' FROM _fx;


SELECT pg_temp.como((SELECT fin FROM _fx));
INSERT INTO public.contas_receber
  (id, descricao, valor, valor_recebido, data_vencimento, status, empresa_id, cliente_nome, pedido_numero, user_id)
SELECT c, '_t', v, r, DATE '2031-01-10', s, empresa, '_t Cliente', p, fin
FROM _fx, LATERAL (VALUES
  (sinal, 6000, 6000, 'pago', 'PED-1'), (parcial, 4000, 500.50, 'parcial', 'PED-1'),
  (aberto, 2000, NULL, 'pendente', 'PED-1'), (outro_pedido, 700, 700, 'pago', 'PED-2'),
  (nao_pago, 900, NULL, 'pendente', 'PED-3'), (avulso, 300, NULL, 'pago', NULL)) v(c, v, r, s, p);

-- Quem pode registrar
SELECT pg_temp.como((SELECT leitor FROM _fx));
SELECT throws_ok($$ SELECT public.registrar_devolucao_sinal((SELECT sinal FROM _fx), 'x') $$, '42501', 'sem_permissao', 'sem papel financeiro não registra');
SELECT pg_temp.como((SELECT estranho FROM _fx));
SELECT throws_ok($$ SELECT public.registrar_devolucao_sinal((SELECT sinal FROM _fx), 'x') $$, 'P0002', 'titulo_nao_encontrado', 'financeiro de outra empresa não enxerga o título');
SELECT pg_temp.como((SELECT fin FROM _fx));
SELECT throws_ok($$ SELECT public.registrar_devolucao_sinal((SELECT sinal FROM _fx), ' ') $$, '23514', 'motivo_obrigatorio', 'motivo é obrigatório');
SELECT throws_ok($$ SELECT public.registrar_devolucao_sinal((SELECT nao_pago FROM _fx), 'x') $$, '23514', 'nada_a_devolver', 'pedido sem recebimento não gera devolução');

-- Devolve tudo o que entrou do pedido
INSERT INTO _r SELECT 'd', public.registrar_devolucao_sinal((SELECT parcial FROM _fx), 'cliente cancelou');
SELECT is((SELECT (j->>'valor')::numeric FROM _r), 6500.50, 'soma tudo o que entrou do pedido, partindo de qualquer título');
SELECT is((SELECT (j->>'titulos_em_aberto')::int FROM _r), 2, 'avisa os títulos do pedido ainda em cobrança');
SELECT is((SELECT count(*)::int FROM public.devolucoes_sinal_titulos), 2, 'só os títulos com dinheiro recebido entram');
SELECT is((SELECT valor || '/' || status FROM public.contas_pagar WHERE id = (SELECT (j->>'conta_pagar_id')::uuid FROM _r)), '6500.50/pendente', 'nasce conta a pagar do valor integral');
SELECT throws_ok($$ SELECT public.registrar_devolucao_sinal((SELECT sinal FROM _fx), 'de novo') $$, '23514', 'nada_a_devolver', 'não devolve duas vezes');
SELECT is((public.registrar_devolucao_sinal((SELECT avulso FROM _fx), 'x')->>'valor')::numeric, 300::numeric, 'título recebido sem valor_recebido usa o valor do título');

-- A conta não encolhe nem some
SELECT pg_temp.dono();
CREATE FUNCTION pg_temp.conta() RETURNS uuid LANGUAGE sql AS $$ SELECT (j->>'conta_pagar_id')::uuid FROM _r WHERE n = 'd' $$;
SELECT pg_temp.como((SELECT fin FROM _fx));
SELECT throws_ok($$ UPDATE public.contas_pagar SET valor = 6000 WHERE id = pg_temp.conta() $$, '42501', 'devolucao_integral_nao_muda', 'não muda o valor');
SELECT throws_ok($$ UPDATE public.contas_pagar SET desconto = 10 WHERE id = pg_temp.conta() $$, '42501', 'devolucao_integral_nao_muda', 'não aceita desconto');
SELECT throws_ok($$ UPDATE public.contas_pagar SET status = 'cancelado' WHERE id = pg_temp.conta() $$, '42501', 'devolucao_integral_nao_muda', 'não se cancela por fora');
SELECT throws_ok($$ UPDATE public.contas_pagar SET deleted_at = now() WHERE id = pg_temp.conta() $$, '42501', 'devolucao_integral_nao_muda', 'não vai para a lixeira');
SELECT throws_ok($$ DELETE FROM public.contas_pagar WHERE id = pg_temp.conta() $$, '42501', 'devolucao_nao_se_exclui', 'não se apaga');

-- Pagar exige aprovação de quem tem alçada
SELECT pg_temp.dono();
INSERT INTO storage.buckets (id, name) VALUES ('financeiro', 'financeiro') ON CONFLICT DO NOTHING;
CREATE FUNCTION pg_temp.paga(p numeric) RETURNS void LANGUAGE plpgsql AS $$
DECLARE v text := '_t/' || gen_random_uuid() || '.pdf'; v_conta uuid := pg_temp.conta();
BEGIN
  PERFORM pg_temp.dono();
  INSERT INTO storage.objects (bucket_id, name) VALUES ('financeiro', v);
  INSERT INTO public.anexos_financeiros (entidade_tipo, entidade_id, empresa_id, user_id, storage_path, finalidade, nome_arquivo, url, created_at)
  SELECT 'contas_pagar', v_conta, empresa, fin, v, 'comprovante_pagamento', 't.pdf', v, clock_timestamp() FROM _fx;
  PERFORM pg_temp.como((SELECT fin FROM _fx));
  PERFORM public.registrar_pagamento_titulo(v_conta, p, (now() AT TIME ZONE 'America/Sao_Paulo')::date);
END $$;
SELECT pg_temp.como((SELECT fin FROM _fx));
SELECT throws_ok($$ SELECT pg_temp.paga(6500.50) $$, '42501', NULL, 'sem aprovação não paga');
INSERT INTO public.solicitacoes_aprovacao (conta_pagar_id, solicitado_por, user_id)
SELECT pg_temp.conta(), fin, fin FROM _fx;
SELECT pg_temp.como((SELECT analista FROM _fx));
SELECT throws_ok($$ SELECT public.aprovar_solicitacao_pagamento((SELECT id FROM public.solicitacoes_aprovacao WHERE conta_pagar_id = pg_temp.conta())) $$, '42501', 'alcada_insuficiente', 'analista não aprova acima do limite');
SELECT pg_temp.como((SELECT coord FROM _fx));
SELECT lives_ok($$ SELECT public.aprovar_solicitacao_pagamento((SELECT id FROM public.solicitacoes_aprovacao WHERE conta_pagar_id = pg_temp.conta())) $$, 'coordenador aprova');
SELECT pg_temp.como((SELECT fin FROM _fx));
SELECT throws_ok($$ UPDATE public.contas_pagar SET status = 'pago', valor_pago = 100 WHERE id = pg_temp.conta() $$, '23514', 'devolucao_incompleta', 'não fecha pagando menos');
SELECT lives_ok($$ SELECT pg_temp.paga(500.50) $$, 'pagamento em partes é aceito');
SELECT is((SELECT status FROM public.devolucoes_sinal WHERE conta_pagar_id = pg_temp.conta()), 'pendente', 'em partes, continua pendente');
SELECT throws_ok($$ SELECT public.anular_devolucao_sinal((SELECT (j->>'devolucao_id')::uuid FROM _r), 'x') $$, '23514', 'devolucao_ja_paga_ou_anulada', 'com dinheiro devolvido não se anula');
SELECT lives_ok($$ SELECT pg_temp.paga(6000) $$, 'paga o restante');
SELECT is((SELECT status FROM public.devolucoes_sinal WHERE conta_pagar_id = pg_temp.conta()), 'devolvida', 'pago por inteiro vira devolvida');

-- Engano: anula com motivo e pode registrar de novo
INSERT INTO _r SELECT 'e', public.registrar_devolucao_sinal((SELECT outro_pedido FROM _fx), 'engano');
SELECT lives_ok($$ SELECT public.anular_devolucao_sinal((SELECT (j->>'devolucao_id')::uuid FROM _r WHERE n = 'e'), 'pedido errado') $$, 'anula antes de pagar');
SELECT is((SELECT status::text FROM public.contas_pagar WHERE id = (SELECT (j->>'conta_pagar_id')::uuid FROM _r WHERE n = 'e')), 'cancelado', 'e cancela a conta');
SELECT lives_ok($$ SELECT public.registrar_devolucao_sinal((SELECT outro_pedido FROM _fx), 'agora sim') $$, 'depois de anulada pode registrar de novo');
SELECT is((SELECT array_agg(acao ORDER BY criado_em) FROM public.devolucoes_sinal_historico WHERE devolucao_id = (SELECT (j->>'devolucao_id')::uuid FROM _r WHERE n = 'e')), ARRAY['registrada', 'anulada'], 'a trilha guarda os dois passos');

-- Leitura e escrita direta
SELECT throws_ok($$ DELETE FROM public.devolucoes_sinal_historico $$, '42501', NULL, 'trilha não se apaga');
SELECT pg_temp.como((SELECT estranho FROM _fx));
SELECT is((SELECT count(*)::int FROM public.devolucoes_sinal) + (SELECT count(*)::int FROM public.devolucoes_sinal_historico), 0, 'outra empresa não vê devolução nem trilha');
SELECT pg_temp.dono();

SELECT * FROM finish();
ROLLBACK;
