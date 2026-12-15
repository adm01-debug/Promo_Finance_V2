-- FIN-23 — apagar uma organização não pode levar os filhos junto.
--
-- `organizacao_membros` e `convites` apontam para `organizacoes(id)` com
-- ON DELETE CASCADE. A policy `organizacoes_delete_responsavel` deixa o
-- próprio responsável (não só admin) apagar a organização, e o CASCADE
-- some com membros e convites de uma vez, sem trilha.
--
-- O caminho de negócio passa a ser desativação (`ativo = false`), que a
-- aplicação já usa para esconder a organização. Para o DELETE não sobrou
-- motivo legítimo, então:
--
--   1. as duas FKs viram ON DELETE RESTRICT — se alguém tentar apagar a
--      organização direto no banco, o PostgreSQL recusa em vez de sumir
--      com o histórico;
--   2. a policy de DELETE sai de `organizacoes` — ninguém apaga pela API.
--
-- Reversível: recriar as FKs como CASCADE e recriar a policy, ambas com o
-- mesmo nome abaixo.

BEGIN;

ALTER TABLE public.organizacao_membros
  DROP CONSTRAINT IF EXISTS organizacao_membros_organizacao_id_fkey;
ALTER TABLE public.organizacao_membros
  ADD CONSTRAINT organizacao_membros_organizacao_id_fkey
  FOREIGN KEY (organizacao_id) REFERENCES public.organizacoes(id) ON DELETE RESTRICT;

ALTER TABLE public.convites
  DROP CONSTRAINT IF EXISTS convites_organizacao_id_fkey;
ALTER TABLE public.convites
  ADD CONSTRAINT convites_organizacao_id_fkey
  FOREIGN KEY (organizacao_id) REFERENCES public.organizacoes(id) ON DELETE RESTRICT;

DROP POLICY IF EXISTS organizacoes_delete_responsavel ON public.organizacoes;

COMMENT ON COLUMN public.organizacoes.ativo IS
  'false = organização desativada. Apagar de fato é bloqueado (FIN-23): o vinculo com membros e convites e RESTRICT e nao ha policy de DELETE.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'organizacoes'
      AND cmd = 'DELETE'
  ) THEN
    RAISE NOTICE 'FIN-23 aplicado: organizacoes sem policy de DELETE';
  END IF;
END
$$;

COMMIT;
