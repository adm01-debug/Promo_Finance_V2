-- Etapas 009-013 (docs/qa/04-PLANO.md) / ACH-DB-01 -- lote 2: segundo formato
-- do predicado legado.
--
-- O lote 1 (20261209092000) fechou as policies que usavam a subconsulta
-- `empresa_id IN (SELECT ... FROM user_empresas WHERE ...)` com os nomes
-- completos das colunas. Sobraram 20 policies com OUTRO formato do mesmo
-- vazamento, e duas delas sao as piores do schema:
--
--   * `anexos_financeiros` (4 policies): `EXISTS (SELECT 1 FROM user_empresas ue
--     WHERE ue.user_id = auth.uid() AND ue.ativo AND ...)` — este formato esta
--     CORRETO quanto a vinculo (checa `ativo`), mas deixa a tabela fora do
--     predicado unico e o inventario da etapa 013 nunca fecha.
--   * `empresas_certificados.cert_empresa_read`, `nfe_recebidas.nfe_rec_empresa_read/update`:
--     NAO checam `ue.ativo`, ou seja, quem foi DESLIGADO da empresa continua
--     lendo certificados digitais e notas fiscais recebidas. E o achado ACH-DB-03.
--   * `categorias`, `custom_field_definitions`, `budgets`, `conformidade_snapshots`,
--     `entregas_obrigacoes`, `custom_field_values`, `evidencias_pacotes`,
--     `partidas_contabeis`: o mesmo `ue` sem o predicado unico.
--
-- Substituicoes feitas (texto exato, revisado linha a linha):
--   EXISTS (... user_empresas ue ... AND ue.empresa_id = X.empresa_id)  ->  empresa_acessivel(X.empresa_id)
--   X.empresa_id IN (SELECT ue.empresa_id FROM user_empresas ue ...)    ->  empresa_acessivel(X.empresa_id)
-- e em `anexos_financeiros` o papel exigido (`ue.role = ANY(...)`) e preservado
-- no lugar do `EXISTS`, para que a regra de negocio continue identica — o que
-- muda e apenas a fonte do vinculo: `user_empresas.ativo` passa a ser exigido
-- em `empresa_acessivel` e o papel sai de `user_empresas.role` para
-- `public.has_any_role(...)`, a mesma funcao que o resto do schema usa.
--
-- Nada mais da expressao e alterado: nome, comando, permissividade e roles
-- ficam iguais (ALTER POLICY preserva).

BEGIN;


-- ---------------------------------------------------------------- anexos_financeiros
ALTER POLICY anexos_financeiros_atualizacao_empresa
  ON public.anexos_financeiros
  USING (public.empresa_acessivel(anexos_financeiros.empresa_id))
  WITH CHECK (((empresa_id IS NOT NULL) AND (empresa_id = private.empresa_da_entidade_financeira(entidade_tipo, entidade_id)) AND ((storage_path IS NULL) OR starts_with(lower(storage_path), lower((((entidade_tipo || '/'::text) || (entidade_id)::text) || '/'::text)))) AND public.empresa_acessivel(anexos_financeiros.empresa_id)));

ALTER POLICY anexos_financeiros_insercao_empresa
  ON public.anexos_financeiros
  WITH CHECK (((empresa_id IS NOT NULL) AND (empresa_id = private.empresa_da_entidade_financeira(entidade_tipo, entidade_id)) AND ((storage_path IS NULL) OR starts_with(lower(storage_path), lower((((entidade_tipo || '/'::text) || (entidade_id)::text) || '/'::text)))) AND public.empresa_acessivel(anexos_financeiros.empresa_id)));

ALTER POLICY anexos_financeiros_leitura_empresa
  ON public.anexos_financeiros
  USING (public.empresa_acessivel(anexos_financeiros.empresa_id));

ALTER POLICY anexos_financeiros_remocao_empresa
  ON public.anexos_financeiros
  USING (public.empresa_acessivel(anexos_financeiros.empresa_id));

-- ---------------------------------------------------------------- budgets
ALTER POLICY "Budgets scoped by owner or empresa"
  ON public.budgets
  USING (((user_id = ( SELECT auth.uid() AS uid)) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR public.empresa_acessivel(company_id)))
  WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR public.empresa_acessivel(company_id)));

-- ---------------------------------------------------------------- categorias
ALTER POLICY "Categorias scoped by empresa"
  ON public.categorias
  USING ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR (public.empresa_acessivel(empresa_id))))
  WITH CHECK ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR (public.empresa_acessivel(empresa_id))));

-- ---------------------------------------------------------------- conformidade_snapshots
ALTER POLICY conformidade_snapshots_empresa_insert
  ON public.conformidade_snapshots
  WITH CHECK ((public.empresa_acessivel(empresa_id)));

ALTER POLICY conformidade_snapshots_empresa_select
  ON public.conformidade_snapshots
  USING ((public.empresa_acessivel(empresa_id)));

ALTER POLICY conformidade_snapshots_empresa_update
  ON public.conformidade_snapshots
  USING ((public.empresa_acessivel(empresa_id)))
  WITH CHECK ((public.empresa_acessivel(empresa_id)));

-- ---------------------------------------------------------------- custom_field_definitions
ALTER POLICY "Custom field definitions scoped by empresa"
  ON public.custom_field_definitions
  USING ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR (public.empresa_acessivel(empresa_id))))
  WITH CHECK ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR (public.empresa_acessivel(empresa_id))));

-- ---------------------------------------------------------------- custom_field_values
ALTER POLICY "Custom field values scoped by definition empresa"
  ON public.custom_field_values
  USING ((EXISTS ( SELECT 1 FROM custom_field_definitions d WHERE ((d.id = custom_field_values.definition_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR public.empresa_acessivel(d.empresa_id))))))
  WITH CHECK ((EXISTS ( SELECT 1 FROM custom_field_definitions d WHERE ((d.id = custom_field_values.definition_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR public.empresa_acessivel(d.empresa_id))))));

-- ---------------------------------------------------------------- empresas_certificados
ALTER POLICY cert_empresa_read
  ON public.empresas_certificados
  USING (public.empresa_acessivel(empresas_certificados.empresa_id));

-- ---------------------------------------------------------------- entregas_obrigacoes
ALTER POLICY entregas_obrigacoes_empresa_insert
  ON public.entregas_obrigacoes
  WITH CHECK ((public.empresa_acessivel(empresa_id)));

ALTER POLICY entregas_obrigacoes_empresa_select
  ON public.entregas_obrigacoes
  USING ((public.empresa_acessivel(empresa_id)));

ALTER POLICY entregas_obrigacoes_empresa_update
  ON public.entregas_obrigacoes
  USING ((public.empresa_acessivel(empresa_id)))
  WITH CHECK ((public.empresa_acessivel(empresa_id)));

-- ---------------------------------------------------------------- evidencias_pacotes
ALTER POLICY "Evidencias scoped by verificacao"
  ON public.evidencias_pacotes
  USING ((EXISTS ( SELECT 1 FROM verificacoes_conformidade vc WHERE ((vc.id = evidencias_pacotes.verificacao_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR public.empresa_acessivel(vc.empresa_id))))))
  WITH CHECK ((EXISTS ( SELECT 1 FROM verificacoes_conformidade vc WHERE ((vc.id = evidencias_pacotes.verificacao_id) AND (has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR public.empresa_acessivel(vc.empresa_id))))));

-- ---------------------------------------------------------------- nfe_recebidas
ALTER POLICY nfe_rec_empresa_read
  ON public.nfe_recebidas
  USING ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR ((empresa_id IS NOT NULL) AND public.empresa_acessivel(nfe_recebidas.empresa_id))));

ALTER POLICY nfe_rec_empresa_update
  ON public.nfe_recebidas
  USING ((has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR ((empresa_id IS NOT NULL) AND public.empresa_acessivel(nfe_recebidas.empresa_id))));

-- ---------------------------------------------------------------- partidas_contabeis
ALTER POLICY "Partidas scoped by lancamento"
  ON public.partidas_contabeis
  USING ((EXISTS ( SELECT 1 FROM lancamentos_contabeis lc WHERE ((lc.id = partidas_contabeis.lancamento_id) AND ((lc.user_id = ( SELECT auth.uid() AS uid)) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR public.empresa_acessivel(lc.empresa_id))))))
  WITH CHECK ((EXISTS ( SELECT 1 FROM lancamentos_contabeis lc WHERE ((lc.id = partidas_contabeis.lancamento_id) AND ((lc.user_id = ( SELECT auth.uid() AS uid)) OR has_role(( SELECT auth.uid() AS uid), 'admin'::app_role) OR public.empresa_acessivel(lc.empresa_id))))));

COMMIT;
