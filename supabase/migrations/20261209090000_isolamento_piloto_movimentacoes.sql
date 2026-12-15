-- Etapa 002 (docs/qa/04-PLANO.md) / ACH-DB-01 — piloto do predicado unico
-- de isolamento por empresa em `movimentacoes`.
--
-- PROBLEMA: a policy unica `Access by empresa_id` (FOR ALL) decide o acesso por
-- uma subconsulta literal a `user_empresas` e concede a qualquer `admin`
-- GLOBAL o acesso a TODAS as empresas, mesmo sem vinculo. O predicado canonico
-- (`empresa_acessivel(empresa_id)`) exige vinculo ativo e devolve `false` para
-- `empresa_id` nulo, entao nao ha escape por linha orfa.
--
-- MEDICAO EM PRODUCAO (2026-12-04, leitura): 42 linhas em `movimentacoes`,
-- 0 com `empresa_id` nulo; 3 usuarios vinculados, 0 admins sem vinculo ativo.
-- Portanto a troca nao retira acesso de ninguem que ja use o sistema.
--
-- O QUE ESTA MIGRATION FAZ:
--   * derruba a policy `FOR ALL` e recria uma policy por comando — o Postgres
--     exige nome unico POR TABELA (nao por comando), entao cada uma ganha
--     sufixo; o nome base `Access by empresa_id` e mantido no prefixo para a
--     auditoria continuar rastreavel;
--   * preserva a exigencia de papel nas escritas (has_any_role) que a policy
--     atual ja nao tinha separado — a leitura passa a ser so por vinculo;
--   * `empresa_id IS NOT NULL` e redundante com `empresa_acessivel` (que ja
--     devolve false para nulo) mas deixa a intencao explicita e protege contra
--     uma futura reescrita da funcao.
--
-- Nao usa CONCURRENTLY (nao e indice) e nao toca em outra tabela.

BEGIN;

DROP POLICY IF EXISTS "Access by empresa_id" ON public.movimentacoes;

CREATE POLICY "Access by empresa_id - leitura" ON public.movimentacoes
  FOR SELECT TO authenticated
  USING (public.empresa_acessivel(empresa_id));

CREATE POLICY "Access by empresa_id - insercao" ON public.movimentacoes
  FOR INSERT TO authenticated
  WITH CHECK (
    empresa_id IS NOT NULL
    AND public.empresa_acessivel(empresa_id)
    AND public.has_any_role(
      (SELECT auth.uid()),
      ARRAY['admin'::public.app_role, 'financeiro'::public.app_role, 'operacional'::public.app_role]
    )
  );

CREATE POLICY "Access by empresa_id - atualizacao" ON public.movimentacoes
  FOR UPDATE TO authenticated
  USING (public.empresa_acessivel(empresa_id))
  WITH CHECK (
    empresa_id IS NOT NULL
    AND public.empresa_acessivel(empresa_id)
    AND public.has_any_role(
      (SELECT auth.uid()),
      ARRAY['admin'::public.app_role, 'financeiro'::public.app_role, 'operacional'::public.app_role]
    )
  );

CREATE POLICY "Access by empresa_id - exclusao" ON public.movimentacoes
  FOR DELETE TO authenticated
  USING (
    public.empresa_acessivel(empresa_id)
    AND public.has_any_role(
      (SELECT auth.uid()),
      ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]
    )
  );

COMMIT;
