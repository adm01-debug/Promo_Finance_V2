-- RLS-GAP-asaas_transfers e RLS-GAP-historico_analises_preditivas da auditoria de
-- 2026-12-05 (banco_rls_seguranca, severidade alta).
--
-- asaas_transfers: "Admins can update transfers" foi criada com roles=public e
--   WITH CHECK nulo. Policy sem WITH CHECK em UPDATE nao valida a linha nova, entao
--   um UPDATE podia mover a transferencia para o empresa_id de outra empresa (e o
--   nome da policy nao checa admin nenhum). Passa a exigir o mesmo predicado da
--   irma de INSERT, empresa_acessivel(empresa_id).
--
-- historico_analises_preditivas: hap_user_insert so conferia user_id = auth.uid().
--   Como user_id e preenchido pelo proprio cliente, dava para gravar analise com
--   empresa_id de outra empresa. Passa a exigir vinculo ativo com a empresa. A
--   policy irma ja fazia essa checagem; as duas ficam equivalentes.

ALTER POLICY "Admins can update transfers" ON public.asaas_transfers
  TO authenticated
  USING (public.empresa_acessivel(empresa_id))
  WITH CHECK (public.empresa_acessivel(empresa_id));

ALTER POLICY "Admins can insert transfers" ON public.asaas_transfers
  TO authenticated
  WITH CHECK (public.empresa_acessivel(empresa_id));

ALTER POLICY "hap_user_insert" ON public.historico_analises_preditivas
  WITH CHECK ((SELECT auth.uid()) = user_id AND public.empresa_acessivel(empresa_id));

-- A irma ja validava empresa_acessivel, mas por dentro de um OR com has_any_role:
-- se aquele ramo mudar, o buraco volta sozinho pela hap_user_insert. As duas
-- ficam com o mesmo predicado para o isolamento nao depender de qual delas existe.
ALTER POLICY "Usuários podem inserir próprias análises ou papel elevado"
  ON public.historico_analises_preditivas
  WITH CHECK ((((user_id = (SELECT auth.uid()))
    OR public.has_any_role((SELECT auth.uid()), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]))
    AND public.empresa_acessivel(empresa_id)));
