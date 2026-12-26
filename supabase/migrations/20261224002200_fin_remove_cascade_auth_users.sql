-- Excluir um usuário do Auth não pode apagar o histórico financeiro dele.
--
-- Seis tabelas de negócio apontam para `auth.users(id)` com ON DELETE CASCADE:
-- contas_pagar, contas_receber, clientes, fornecedores, aprovacao_assinaturas e
-- anomalias_detectadas. Um `DELETE` em auth.users (painel do Supabase, Admin API
-- ou SQL) leva junto conta a pagar, conta a receber, cadastro, assinatura de
-- aprovação e anomalia — exatamente o hard delete que a FIN-12
-- (20261224000100) proibiu no app ao trocar DELETE por arquivamento.
--
-- Medição em produção (2026-12-23): contas_pagar 20/20 linhas com user_id,
-- contas_receber 20/20, fornecedores 5/5 — 45 linhas de 1 usuário sumiriam
-- hoje; clientes, aprovacao_assinaturas e anomalias_detectadas ainda sem
-- linhas com user_id, mas a FK vale para o que entrar depois.
--
-- A FK passa a ser ON DELETE SET NULL: o usuário sai, o registro fica (perde só
-- a autoria). Exceção medida: `aprovacao_assinaturas.user_id` é NOT NULL, e o
-- PostgreSQL recusa SET NULL em coluna NOT NULL; lá a FK vira ON DELETE
-- RESTRICT, que bloqueia a exclusão do usuário em vez de apagar a assinatura —
-- o mais seguro para uma trilha de aprovação.
--
-- CASCADE continua onde é correto: profiles, user_roles, user_empresas,
-- user_preferences, sessões e preferências — dados do próprio usuário.
--
-- O bloco abaixo lê `attnotnull` no momento da execução e escolhe SET NULL ou
-- RESTRICT por coluna, então é idempotente e sobrevive ao replay do zero mesmo
-- se a nulidade mudar.

BEGIN;

DO $$
DECLARE
  alvo  record;
  acao  text;
BEGIN
  FOR alvo IN
    SELECT * FROM (VALUES
      ('contas_pagar',          'user_id', 'contas_pagar_user_id_fkey'),
      ('contas_receber',        'user_id', 'contas_receber_user_id_fkey'),
      ('clientes',              'user_id', 'clientes_user_id_fkey'),
      ('fornecedores',          'user_id', 'fornecedores_user_id_fkey'),
      ('aprovacao_assinaturas', 'user_id', 'aprovacao_assinaturas_user_id_fkey'),
      ('anomalias_detectadas',  'user_id', 'anomalias_detectadas_user_id_fkey')
    ) AS t(tabela, coluna, fk)
  LOOP
    IF to_regclass('public.' || alvo.tabela) IS NULL THEN
      RAISE NOTICE 'tabela public.% ausente, pulando', alvo.tabela;
      CONTINUE;
    END IF;

    SELECT CASE WHEN a.attnotnull THEN 'RESTRICT' ELSE 'SET NULL' END
      INTO acao
      FROM pg_attribute a
     WHERE a.attrelid = ('public.' || alvo.tabela)::regclass
       AND a.attname  = alvo.coluna
       AND a.attnum > 0
       AND NOT a.attisdropped;

    IF acao IS NULL THEN
      RAISE NOTICE 'coluna %.% ausente, pulando', alvo.tabela, alvo.coluna;
      CONTINUE;
    END IF;

    EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I',
                   alvo.tabela, alvo.fk);
    EXECUTE format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id) ON DELETE %s',
      alvo.tabela, alvo.fk, alvo.coluna, acao);
    EXECUTE format(
      'COMMENT ON CONSTRAINT %I ON public.%I IS %L',
      alvo.fk, alvo.tabela,
      'Excluir o usuário do Auth não apaga o histórico financeiro: ON DELETE '
      || acao || CASE WHEN acao = 'RESTRICT'
                      THEN ' (coluna NOT NULL — SET NULL é impossível; a exclusão do usuário é bloqueada).'
                      ELSE ' (o registro fica, perde só a autoria).' END);

    RAISE NOTICE 'public.%.% -> ON DELETE %', alvo.tabela, alvo.coluna, acao;
  END LOOP;
END
$$;

COMMIT;
