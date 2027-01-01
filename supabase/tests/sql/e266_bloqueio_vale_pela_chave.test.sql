-- ============================================================
-- pgTAP: E266 - o bloqueio do Singu vale pela CHAVE
-- ------------------------------------------------------------
-- Pendencia 1 do Sentinela: fornecedor SEM ligacao com o Singu pagava numa
-- chave que o Singu ja tinha bloqueado. O bloqueio so era aplicado dentro de
-- private.aplica_chave_pix_singu, que percorre fornecedores com singu_empresa_id.
--
-- Este teste EXECUTA de verdade (nao le o corpo da funcao): monta um fornecedor
-- sem singu_empresa_id, cadastra a chave aqui na mao e chama
-- public.reservar_pix_fornecedor. A chave existe no Singu e esta bloqueada.
--
-- Como rodar:
--   psql "$DATABASE_URL" -f supabase/tests/sql/e266_bloqueio_vale_pela_chave.test.sql
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap;

SELECT plan(10);

-- ---------- fixtures ----------
CREATE TEMP TABLE _fx AS SELECT
  gen_random_uuid() AS empresa, gen_random_uuid() AS user_pediu, gen_random_uuid() AS user_paga,
  gen_random_uuid() AS fornecedor, gen_random_uuid() AS conta_pagar, gen_random_uuid() AS chave_id,
  gen_random_uuid() AS singu_empresa, gen_random_uuid() AS singu_chave,
  '12345678000199'::text AS cnpj, '+5511987654321'::text AS telefone;

INSERT INTO auth.users (id, email) VALUES
  ((SELECT user_pediu FROM _fx), 'e266.pediu@teste.invalid'),
  ((SELECT user_paga FROM _fx), 'e266.paga@teste.invalid');

INSERT INTO public.empresas (id, cnpj, razao_social, user_id) SELECT empresa, cnpj, '_t Empresa E266', user_pediu FROM _fx;

-- O gatilho de duplicidade le a configuracao da empresa; sem ela o insert da
-- conta a pagar aborta antes de a reserva de PIX ser exercitada.
INSERT INTO public.configuracoes_duplicidade (empresa_id, campos_validacao, ativo, tolerancia_dias)
SELECT empresa, ARRAY['fornecedor_id', 'valor', 'data_vencimento']::text[], true, 0 FROM _fx;

-- Fornecedor sem ligacao com o Singu: singu_empresa_id fica NULL de proposito.
INSERT INTO public.fornecedores (id, empresa_id, razao_social, cnpj, singu_empresa_id)
SELECT fornecedor, empresa, '_t Fornecedor sem Singu', cnpj, NULL FROM _fx;

-- Chave cadastrada aqui na mao (singu_chave_pix_id NULL), validada e com mais de 24 h.
INSERT INTO public.fornecedor_chaves_pix
  (id, empresa_id, fornecedor_id, chave_pix, tipo_chave, titular_documento, status,
   cadastrada_por, cadastrada_em, video_validacao_ref, validada_por, validada_em, singu_chave_pix_id)
SELECT chave_id, empresa, fornecedor, telefone, 'PHONE', cnpj, 'validada',
       user_pediu, now() - interval '30 days', 'video/_t', user_pediu, now() - interval '29 days', NULL
FROM _fx;

-- Conta a pagar do fornecedor, pendente.
INSERT INTO public.contas_pagar (id, descricao, valor, data_vencimento, status, empresa_id, fornecedor_id, fornecedor_nome, user_id, numero_documento)
SELECT conta_pagar, '_t E266 conta', 100, CURRENT_DATE, 'pendente', empresa, fornecedor, '_t Fornecedor sem Singu', user_pediu, 'E266-1' FROM _fx;

-- No Singu: a mesma chave aparece bloqueada, com motivo.
INSERT INTO private.singu_chaves_pix
  (singu_chave_pix_id, singu_empresa_id, tipo_chave, chave_pix, titular_documento,
   video_validacao_ref, cadastrada_por, cadastrada_em, validada_por, validada_em,
   bloqueada_em, motivo_bloqueio)
SELECT singu_chave, singu_empresa, 'PHONE', telefone, cnpj,
       'video/singu', user_pediu, now() - interval '40 days', user_pediu, now() - interval '39 days',
       now() - interval '2 days', 'Conta encerrada por fraude'
FROM _fx;

-- ---------- 1. predicado ----------
SELECT is(private.chave_bloqueada_no_singu((SELECT telefone FROM _fx), 'PHONE'),
          'Conta encerrada por fraude',
          'a chave bloqueada no Singu e reconhecida mesmo sem ligacao do fornecedor');

SELECT is(private.chave_bloqueada_no_singu('+5511900000000', 'PHONE'), NULL::text,
          'chave que o Singu nao bloqueou continua livre');

-- ---------- 2. pagamento recusado ----------
SELECT is(
  (public.reservar_pix_fornecedor(
     (SELECT user_paga FROM _fx), (SELECT empresa FROM _fx), (SELECT conta_pagar FROM _fx),
     100::numeric, 'e266-teste-1', NULL, '_t pix', false)) ->> 'codigo',
  'chave_bloqueada_no_singu',
  'o PIX para a chave bloqueada e recusado');

SELECT ok(
  (public.reservar_pix_fornecedor(
     (SELECT user_paga FROM _fx), (SELECT empresa FROM _fx), (SELECT conta_pagar FROM _fx),
     100::numeric, 'e266-teste-1', NULL, '_t pix', false)) ->> 'mensagem'
     LIKE '%Conta encerrada por fraude%',
  'e o motivo do bloqueio aparece na tela');

-- ---------- 3. revogacao por chave ----------
-- Sem fornecedor ligado a empresa do Singu, a rotina devolve 0; o ponto e que
-- a revogacao por chave acontece mesmo assim (provado na assercao seguinte).
SELECT lives_ok(
  format('SELECT private.aplica_chave_pix_singu(%L)', (SELECT singu_empresa FROM _fx)),
  'a rotina do Singu roda sem fornecedor ligado');

SELECT is(
  (SELECT status || ' ' || COALESCE(motivo_revogacao, 'sem motivo')
     FROM public.fornecedor_chaves_pix WHERE id = (SELECT chave_id FROM _fx)),
  'revogada Conta encerrada por fraude',
  'a chave do fornecedor sem Singu fica revogada, com o motivo gravado');

-- ---------- 4. validada de novo ----------
CREATE FUNCTION pg_temp.valida_no_singu(p_cadastro uuid, p_quando timestamptz) RETURNS void LANGUAGE sql AS $$
  INSERT INTO private.singu_chaves_pix
    (singu_chave_pix_id, singu_empresa_id, tipo_chave, chave_pix, titular_documento,
     video_validacao_ref, cadastrada_por, cadastrada_em, validada_por, validada_em)
  SELECT gen_random_uuid(), p_cadastro, 'PHONE', telefone, cnpj, 'video/novo', user_pediu, p_quando, user_pediu, p_quando
    FROM _fx $$;

SELECT pg_temp.valida_no_singu(gen_random_uuid(), now() - interval '1 day') FROM _fx;
SELECT is(private.chave_bloqueada_no_singu((SELECT telefone FROM _fx), 'PHONE'), 'Conta encerrada por fraude',
          'a validacao de outro cadastro nao libera a chave');

SELECT pg_temp.valida_no_singu(singu_empresa, now() - interval '3 days') FROM _fx;
SELECT is(private.chave_bloqueada_no_singu((SELECT telefone FROM _fx), 'PHONE'), 'Conta encerrada por fraude',
          'nem a validacao anterior ao bloqueio');

SELECT pg_temp.valida_no_singu(singu_empresa, now() - interval '1 day') FROM _fx;
SELECT is(private.chave_bloqueada_no_singu((SELECT telefone FROM _fx), 'PHONE'), NULL::text,
          'o mesmo cadastro validou depois do bloqueio: a chave esta livre');

UPDATE public.fornecedor_chaves_pix SET status = 'validada', revogada_em = NULL, motivo_revogacao = NULL
 WHERE id = (SELECT chave_id FROM _fx);
SELECT private.aplica_chave_pix_singu(singu_empresa) FROM _fx;
SELECT is((SELECT status FROM public.fornecedor_chaves_pix WHERE id = (SELECT chave_id FROM _fx)), 'validada',
          'e a rotina nao revoga de novo');

SELECT * FROM finish();

ROLLBACK;
