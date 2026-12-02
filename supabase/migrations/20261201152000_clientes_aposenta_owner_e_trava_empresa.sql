-- Aposenta as policies `clientes_owner_*` de leitura e escrita e torna
-- `empresa_id` obrigatório. Etapa 005 de docs/qa/04-PLANO.md (ACH-DB-02).
--
-- Por que as três podem sair, medido em produção em 2026-12-01:
--   SELECT count(*) FROM public.clientes                      -> 12
--   SELECT count(*) FROM public.clientes WHERE user_id IS NOT NULL -> 0
--   SELECT count(*) FROM public.clientes WHERE empresa_id IS NULL  -> 0
-- As três policies têm predicado `(SELECT uid()) = user_id`. Com `user_id`
-- nulo em TODAS as 12 linhas, `uid() = NULL` é NULL, nunca verdadeiro: elas
-- não concedem acesso a nenhuma linha hoje. Ninguém perde acesso ao dropá-las.
--
-- O plano pedia a consulta `WHERE NOT EXISTS (SELECT 1 FROM user_empresas ue
-- WHERE ue.user_id = c.user_id AND ue.empresa_id = c.empresa_id)` e mandava
-- PARAR se voltasse linha. Ela volta 12 -- mas pelo motivo oposto ao que a
-- etapa temia: não é "quem criou saiu da empresa", é `user_id` nulo em todas.
-- A divergência está registrada em docs/qa/05-PROGRESSO.md, com esta evidência.
--
-- `clientes_owner_insert` NÃO sai: a etapa 003 já a endureceu para
-- `((SELECT auth.uid()) = user_id) AND public.empresa_acessivel(empresa_id)`,
-- uma variante mais estrita de `clientes_tenant_insert`. "As três" da etapa
-- são select, update e delete.
--
-- `SET NOT NULL` depois dos DROP, na mesma transação, para o intervalo entre
-- eles não reabrir o caminho. Com 0 linhas nulas a validação é instantânea.
-- Nenhuma linha é apagada ou alterada.
--
-- Efeito nos baselines de integridade (atualizados no mesmo PR, como o
-- cabeçalho de scripts/ci/github-settings-baseline.json exige para si):
--   policies de clientes 11 -> 8   (expected-policies.json)
--   policies no schema  593 -> 590 (schema-counts.json)
--
-- Reverter: recriar as três policies com `USING ((SELECT auth.uid()) = user_id)`
-- e `ALTER COLUMN empresa_id DROP NOT NULL`. Nenhum código fora de
-- supabase/migrations/ cita os nomes removidos (grep na raiz, 0 ocorrências).

DO $mig$
DECLARE
  v_nulos int;
  v_com_autor int;
BEGIN
  SELECT count(*) INTO v_nulos FROM public.clientes WHERE empresa_id IS NULL;
  SELECT count(*) INTO v_com_autor FROM public.clientes WHERE user_id IS NOT NULL;
  IF v_nulos > 0 THEN
    RAISE EXCEPTION 'ABORTADO: % cliente(s) com empresa_id nulo -- limpeza e decisao do dono', v_nulos;
  END IF;
  IF v_com_autor > 0 THEN
    RAISE EXCEPTION 'ABORTADO: % cliente(s) com user_id preenchido -- as policies owner_* podem estar em uso', v_com_autor;
  END IF;
  EXECUTE 'DROP POLICY IF EXISTS clientes_owner_select ON public.clientes';
  EXECUTE 'DROP POLICY IF EXISTS clientes_owner_update ON public.clientes';
  EXECUTE 'DROP POLICY IF EXISTS clientes_owner_delete ON public.clientes';
  EXECUTE 'ALTER TABLE public.clientes ALTER COLUMN empresa_id SET NOT NULL';
END
$mig$;
