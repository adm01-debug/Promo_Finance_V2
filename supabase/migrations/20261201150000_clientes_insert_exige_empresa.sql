-- Fecha a criação de cliente sem empresa. Etapa 003 de docs/qa/04-PLANO.md
-- (achado ACH-DB-02).
--
-- Estado medido em produção em 2026-12-01, antes desta migration: as DUAS
-- policies de INSERT de public.clientes aceitavam `empresa_id` nulo --
--   clientes_tenant_insert  WITH CHECK ((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id))
--   clientes_owner_insert   WITH CHECK (((SELECT uid()) = user_id) AND ((empresa_id IS NULL) OR empresa_membro_ativo(empresa_id)))
-- -- e policy PERMISSIVE soma em OR: basta UMA aceitar para o INSERT passar.
-- Com `empresa_id` nulo o cliente fica fora de qualquer isolamento por empresa,
-- e as policies de leitura/alteração/exclusão que também carregam o escape
-- (etapa 004) o entregam a qualquer usuário autenticado.
--
-- Prova do furo, executada antes da mudança (DO block com
-- set_config('request.jwt.claims') do usuário de papel `visualizador`,
-- revertido por RAISE EXCEPTION):
--   uid_visto=f7a409e0-...                                    (claims aplicadas)
--   predicado_tenant_insert_hoje(empresa_nula)=true           <-- o furo
--   empresa_acessivel(NULL)=false
--   empresa_acessivel(empresa_do_usuario)=true
--   has_any_role(visualizador,[admin,financeiro,operacional])=false
--
-- A correção troca o predicado pelo canônico `empresa_acessivel(empresa_id)`.
-- Não é preciso prefixar `empresa_id IS NOT NULL AND`: o corpo da função já
-- começa com `SELECT _empresa_id IS NOT NULL AND EXISTS (...)`, e
-- `empresa_acessivel(NULL)` devolve false (medido acima).
--
-- DIVERGÊNCIA DO PLANO, registrada em docs/qa/05-PROGRESSO.md: a etapa 003
-- afirma que `clientes_owner_insert` "não abre o caminho para empresa nula".
-- Abre: o `with_check` dela tem o mesmo `(empresa_id IS NULL) OR ...`. Como a
-- própria etapa exige provar que a "inserção com autoria" também passa a ser
-- recusada, as duas policies de INSERT entram aqui.
--
-- Fora do escopo desta migration, de propósito: o escape nas policies de
-- SELECT/UPDATE/DELETE (etapa 004), as `clientes_owner_*` de leitura e escrita
-- (etapa 005) e `NOT NULL` na coluna (etapa 005, junto da limpeza). Nenhuma
-- linha é alterada; hoje são 12 clientes e 0 com `empresa_id` nulo.
--
-- Os quatro comandos rodaram dentro de um DO block (transação única), para não
-- existir instante sem policy de INSERT na tabela.

DO $mig$
BEGIN
  EXECUTE 'DROP POLICY IF EXISTS clientes_tenant_insert ON public.clientes';
  EXECUTE 'CREATE POLICY clientes_tenant_insert ON public.clientes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (public.empresa_acessivel(empresa_id))';
  EXECUTE 'DROP POLICY IF EXISTS clientes_owner_insert ON public.clientes';
  EXECUTE 'CREATE POLICY clientes_owner_insert ON public.clientes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((SELECT auth.uid()) = user_id) AND public.empresa_acessivel(empresa_id))';
END
$mig$;
