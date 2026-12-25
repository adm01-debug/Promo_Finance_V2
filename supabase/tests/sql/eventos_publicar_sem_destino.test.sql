-- Guarda: publicar um evento que nenhum destino ativo assina não pode voltar a
-- ser indistinguível de sucesso, e o fato do Finance não pode se perder.
--
-- Desde a 20261225180000 (kit 0.20.7) são duas camadas:
--   * `public.eventos_publicar` (kit): sem destino ativo registra a tentativa em
--     evento_publicacao_falha COM o payload, não grava na outbox e devolve o texto
--     'sem_destino_ativo'. Só service_role executa.
--   * `private.finance_fato_publicar` (Finance): é o que `processar_pagamento_
--     solicitado`, `liberar_parcelas` e `registrar_comprovante_pagamento_pix`
--     chamam. Mantém a decisão da 20261216090000: o fato fica na outbox e o
--     evento_id volta sempre.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(20);

SELECT has_table('public', 'evento_publicacao_falha',
  'public.evento_publicacao_falha deve existir (é onde a tentativa perdida fica)');

SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.evento_publicacao_falha'::regclass),
  true,
  'evento_publicacao_falha deve ter RLS ligada');

SELECT ok(
  NOT has_table_privilege('anon', 'public.evento_publicacao_falha', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.evento_publicacao_falha', 'SELECT'),
  'anon e authenticated não podem ler evento_publicacao_falha');

SELECT is(
  (SELECT prosecdef FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'eventos_publicar'),
  true,
  'eventos_publicar deve seguir SECURITY DEFINER');

SELECT ok(
  (SELECT array_to_string(proconfig, ',') LIKE '%search_path=%'
     FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'eventos_publicar'),
  'eventos_publicar deve ter search_path fixo');

SELECT ok(
  NOT has_function_privilege('authenticated', 'public.eventos_publicar(text,text,jsonb,jsonb,text,integer)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.eventos_publicar(text,text,jsonb,jsonb,text,integer)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'private.finance_fato_publicar(text,text,jsonb,jsonb,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'private.finance_fato_publicar(text,text,jsonb,jsonb,text)', 'EXECUTE'),
  'usuário logado e anônimo não publicam (nem pelo kit, nem pela função do Finance)');

-- Sem chave de negócio não há idempotência: é o caminho do pagamento em dobro.
SELECT throws_ok(
  $$ SELECT private.finance_fato_publicar('guarda.sem_chave', 'finance', '{}'::jsonb, '{}'::jsonb, NULL) $$,
  '22023',
  NULL,
  'publicar sem chave de negócio deve ser recusado');

-- ------------------------------------------------------------
-- Kit puro: sem destino, registra a tentativa e NÃO grava na outbox.
-- ------------------------------------------------------------
SELECT is(
  public.eventos_publicar('guarda.kit_sem_destino', 'finance', '{"a":1}'::jsonb, '{}'::jsonb, 'guarda:kit'),
  'sem_destino_ativo',
  'kit: sem destino ativo devolve o texto sem_destino_ativo');

SELECT is(
  (SELECT count(*)::int FROM public.outbox WHERE tipo = 'guarda.kit_sem_destino'),
  0,
  'kit: sem destino, nada vai para a outbox');

SELECT is(
  (SELECT f.dados FROM public.evento_publicacao_falha f
    WHERE f.tipo = 'guarda.kit_sem_destino' AND f.motivo = 'sem_destino'),
  '{"a":1}'::jsonb,
  'kit: a tentativa sem destino guarda o payload (dá para republicar)');

-- ------------------------------------------------------------
-- Função do Finance: o fato fica na outbox e o evento_id volta.
-- ------------------------------------------------------------
-- Statement própria: a publicação tem de terminar antes das contagens.
CREATE TEMP TABLE guarda_sem_destino AS
  SELECT private.finance_fato_publicar(
    'guarda.tipo_sem_destino', 'finance', '{"b":2}'::jsonb, '{}'::jsonb, 'guarda:1') AS evento_id;

SELECT isnt(
  (SELECT evento_id FROM guarda_sem_destino),
  NULL,
  'sem destino, o Finance continua recebendo o evento_id (marca de idempotência do chamador)');

SELECT is(
  (SELECT count(*)::int FROM public.evento_publicacao_falha
    WHERE tipo = 'guarda.tipo_sem_destino' AND motivo = 'sem_destino'),
  1,
  'a tentativa sem destino deve ficar registrada com motivo sem_destino');

SELECT is(
  (SELECT o.evento_id FROM public.outbox o WHERE o.tipo = 'guarda.tipo_sem_destino'),
  (SELECT evento_id FROM guarda_sem_destino),
  'sem destino, o fato do Finance fica na outbox com o evento_id devolvido');

SELECT is(
  (SELECT count(*)::int FROM public.outbox_entregas e
     JOIN guarda_sem_destino g ON g.evento_id = e.evento_id),
  0,
  'sem destino, nenhuma entrega deve ser criada');

SELECT is(
  private.finance_fato_publicar('guarda.tipo_sem_destino', 'finance', '{"b":2}'::jsonb, '{}'::jsonb, 'guarda:1'),
  (SELECT evento_id FROM guarda_sem_destino),
  'publicar de novo a mesma chave sem destino deve devolver o mesmo evento_id');

-- ------------------------------------------------------------
-- O destino passa a existir depois: o fato guardado chega nele.
-- ------------------------------------------------------------
INSERT INTO public.evento_destinos (nome, url, segredo_env, tipos, ativo)
VALUES ('guarda_tardio', 'https://exemplo.invalid/eventos-inbox', 'PROMO_EVENTOS_GUARDA',
        ARRAY['guarda.tipo_sem_destino'], true);

SELECT cmp_ok(
  public.eventos_republicar_sem_destino('guarda.tipo_sem_destino', 10), '>=', 1,
  'eventos_republicar_sem_destino (kit) resolve as tentativas do tipo');

SELECT is(
  (SELECT array_agg(e.destino || ':' || e.status) FROM public.outbox_entregas e
     JOIN guarda_sem_destino g ON g.evento_id = e.evento_id),
  ARRAY['guarda_tardio:pendente'],
  'republicar cria a entrega que faltava para o evento que já estava na outbox');

SELECT is(
  (SELECT count(*)::int FROM public.evento_publicacao_falha
    WHERE tipo = 'guarda.tipo_sem_destino' AND republicado_em IS NULL),
  0,
  'nenhuma tentativa do tipo fica aberta depois de republicar');

-- ------------------------------------------------------------
-- Com destino ativo o caminho feliz segue intacto: outbox + uma entrega.
-- ------------------------------------------------------------
INSERT INTO public.evento_destinos (nome, url, segredo_env, tipos, ativo)
VALUES ('guarda_destino', 'https://exemplo.invalid/eventos-inbox', 'PROMO_EVENTOS_GUARDA',
        ARRAY['guarda.com_destino'], true);

CREATE TEMP TABLE guarda_publicado AS
  SELECT private.finance_fato_publicar(
    'guarda.com_destino', 'finance', '{}'::jsonb, '{}'::jsonb, 'guarda:2') AS evento_id;

SELECT is(
  (SELECT count(*)::int FROM public.outbox_entregas e
     JOIN guarda_publicado p ON p.evento_id = e.evento_id),
  1,
  'com destino ativo, publicar deve criar exatamente uma entrega');

SELECT is(
  (SELECT count(*)::int FROM public.evento_publicacao_falha WHERE tipo = 'guarda.com_destino'),
  0,
  'com destino ativo, nenhuma tentativa perdida é registrada');

SELECT * FROM finish();
ROLLBACK;
