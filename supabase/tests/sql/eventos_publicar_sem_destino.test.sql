-- Guarda: publicar um evento que nenhum destino ativo assina não pode voltar a
-- ser indistinguível de sucesso. `private.processar_pagamento_solicitado` e
-- `private.liberar_parcelas` publicam por esse caminho; com evento_destinos
-- vazia o Finance "avisava" Supply e Tarefas sem avisar ninguém e sem registro.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap;
SELECT plan(12);

SELECT has_table('public', 'evento_publicacao_falha',
  'public.evento_publicacao_falha deve existir (é onde a tentativa perdida fica)');

SELECT is(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.evento_publicacao_falha'::regclass),
  true,
  'evento_publicacao_falha deve ter RLS ligada');

SELECT is(
  (SELECT count(*)::int FROM information_schema.role_table_grants
    WHERE table_schema = 'public' AND table_name = 'evento_publicacao_falha'
      AND grantee IN ('anon', 'authenticated')),
  0,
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

-- Sem chave de negócio não há idempotência: é o caminho do pagamento em dobro.
SELECT throws_ok(
  $$ SELECT public.eventos_publicar('guarda.sem_chave', 'finance', '{}'::jsonb, '{}'::jsonb, NULL) $$,
  '22023',
  NULL,
  'publicar sem chave de negócio deve ser recusado');

-- Nenhum destino assina este tipo: a publicação não pode virar linha na outbox.
-- Statement própria: a publicação tem de terminar antes das contagens.
CREATE TEMP TABLE guarda_sem_destino AS
  SELECT public.eventos_publicar(
    'guarda.tipo_sem_destino', 'finance', '{}'::jsonb, '{}'::jsonb, 'guarda:1') AS evento_id;

SELECT isnt(
  (SELECT evento_id FROM guarda_sem_destino),
  NULL,
  'sem destino, publicar deve continuar devolvendo o evento_id (marca de idempotência do chamador)');

SELECT is(
  (SELECT count(*)::int FROM public.evento_publicacao_falha
    WHERE tipo = 'guarda.tipo_sem_destino' AND motivo = 'sem_destino'),
  1,
  'a tentativa sem destino deve ficar registrada com motivo sem_destino');

SELECT is(
  (SELECT count(*)::int FROM public.outbox WHERE tipo = 'guarda.tipo_sem_destino'),
  1,
  'sem destino, o evento deve ficar na outbox para ser recuperável depois');

SELECT is(
  (SELECT count(*)::int FROM public.outbox_entregas e
     JOIN guarda_sem_destino g ON g.evento_id = e.evento_id),
  0,
  'sem destino, nenhuma entrega deve ser criada');

SELECT is(
  public.eventos_publicar('guarda.tipo_sem_destino', 'finance', '{}'::jsonb, '{}'::jsonb, 'guarda:1'),
  (SELECT evento_id FROM guarda_sem_destino),
  'republicar a mesma chave sem destino deve devolver o mesmo evento_id');

-- Com destino ativo o caminho feliz segue intacto: outbox + entrega.
INSERT INTO public.evento_destinos (nome, url, segredo_env, tipos, ativo)
VALUES ('guarda_destino', 'https://exemplo.invalid/eventos-inbox', 'PROMO_EVENTOS_GUARDA',
        ARRAY['guarda.com_destino'], true);

-- Statement própria: a publicação tem de terminar antes da contagem.
CREATE TEMP TABLE guarda_publicado AS
  SELECT public.eventos_publicar(
    'guarda.com_destino', 'finance', '{}'::jsonb, '{}'::jsonb, 'guarda:2') AS evento_id;

SELECT is(
  (SELECT count(*)::int FROM public.outbox_entregas e
     JOIN guarda_publicado p ON p.evento_id = e.evento_id),
  1,
  'com destino ativo, publicar deve criar exatamente uma entrega');

SELECT * FROM finish();
ROLLBACK;
