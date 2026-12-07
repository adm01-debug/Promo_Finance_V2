-- Etapa 043 de docs/qa/04-PLANO.md (ACH-RLS-02): tira o escape
-- `empresa_id IS NULL` das policies de leitura de `acessos_suspeitos` e
-- `analises_credito`.
--
-- Medido em produção em 2026-12-04 (projeto bwwbeyolnnzppeuhgkcd):
--
--   acessos_suspeitos_tenant_select  SELECT  authenticated
--     has_role(auth.uid(),'admin') AND ((empresa_id IS NULL) OR empresa_acessivel(empresa_id))
--   analises_credito_leitura_financeiro  SELECT  authenticated
--     has_any_role(auth.uid(), ARRAY['admin','financeiro']) AND ((empresa_id IS NULL) OR empresa_acessivel(empresa_id))
--
-- Nenhuma outra policy de SELECT das duas tabelas: não há OR permissivo a
-- anular a correção. `empresa_acessivel` já devolve falso para NULL (o corpo
-- começa com `_empresa_id IS NOT NULL AND ...`), então remover o ramo basta.
--
-- Contagem de linhas com empresa_id nulo (2026-12-04):
--   acessos_suspeitos  0  -> nada deixa de ser visível
--   analises_credito  59  -> todas `promo_champions`, status `pendente`, callback
--                            `pendente`, criadas entre 2026-12-01 e 2026-12-04,
--                            nenhuma com cliente_id, cnpj, limite ou decisão.
--                            São solicitações que não casaram com nenhum
--                            cadastro de `clientes` (credito-solicitacao deixa
--                            empresa_id nulo quando o CNPJ não casa).
--                            Decisão do dono: NÃO atribuir empresa por conta
--                            própria (não há como provar qual é). Depois desta
--                            migration essas 59 linhas deixam de aparecer na
--                            tela de análise de crédito até receberem empresa.
--                            O gate da etapa 044 fecha a porta para as novas.
--
-- Papel e comando das duas policies ficam iguais; só sai o ramo nulo.
--
-- Contagens: acessos_suspeitos 1 -> 1; analises_credito 1 -> 1; total do schema
-- 589 -> 589.
--
-- Reverter: recriar as duas policies com `((empresa_id IS NULL) OR
-- public.empresa_acessivel(empresa_id))` no USING.

DROP POLICY IF EXISTS analises_credito_leitura_financeiro ON public.analises_credito;
CREATE POLICY analises_credito_leitura_financeiro ON public.analises_credito
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    public.has_any_role(auth.uid(), ARRAY['admin','financeiro']::app_role[])
    AND public.empresa_acessivel(empresa_id)
  );

DROP POLICY IF EXISTS acessos_suspeitos_tenant_select ON public.acessos_suspeitos;
CREATE POLICY acessos_suspeitos_tenant_select ON public.acessos_suspeitos
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    AND public.empresa_acessivel(empresa_id)
  );
