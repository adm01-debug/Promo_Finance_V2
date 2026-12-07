-- Itens 24 e 26 de docs/auditoria/AUDITORIA_PENDENCIAS_DOCS_2026-12-05.md
--
-- #24: fn_audit_tributario e trigger function. Trigger function nao e chamada
--      por HTTP: quando o PostgREST a expoe, anon/authenticated a invocam fora do
--      contexto do trigger (auth.uid() nulo, NEW/OLD nulos) e o INSERT em
--      auditoria_tributaria roda com os privilegios do dono. Revogar nao afeta o
--      trigger, que executa como o dono da tabela.
--      is_user_locked e resolve_sso_providers_for_domain ficam publicas porque o
--      front as chama ANTES do login; nenhuma das duas devolve dado de empresa.
--
-- #26: cinco policies FOR ALL decidiam admin lendo profiles.role (texto livre em
--      profiles, editavel pelo proprio usuario) em vez de user_roles/app_role. Um
--      profiles.role='super_admin' escrito a mao dava escrita em solicitacoes_lgpd,
--      entregas_obrigacoes, elisao_regras_creditos, saved_filters e
--      user_active_filters sem nenhum vinculo em user_roles. Mesmo padrao do
--      ACH-DB-01: passa a usar has_role(auth.uid(),'admin') OR o predicado de
--      empresa. Medicao antes da troca: nenhum profiles.role='super_admin' em
--      producao (so admin=2, visualizador=1), entao ninguem perde acesso.

REVOKE ALL ON FUNCTION public.fn_audit_tributario() FROM PUBLIC, anon, authenticated;

-- user_active_filters e por usuario: o dono do filtro ja e o predicado; o
-- bypass de admin entra so para quem e admin de verdade em user_roles.
ALTER POLICY "admins_all_user_active_filters" ON public.user_active_filters
  USING (user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

ALTER POLICY "solicitacoes_lgpd_admin_all" ON public.solicitacoes_lgpd
  USING (public.empresa_acessivel(empresa_id) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.empresa_acessivel(empresa_id) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- elisao_regras_creditos e catalogo global (sem empresa_id): admin de user_roles
-- escreve, autenticado le (a leitura ja e aberta e continua assim).
ALTER POLICY "elisao_regras_creditos_admin" ON public.elisao_regras_creditos
  USING ((SELECT auth.uid()) IS NOT NULL OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

ALTER POLICY "entregas_obrigacoes_admin_all" ON public.entregas_obrigacoes
  USING (public.empresa_acessivel(empresa_id) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.empresa_acessivel(empresa_id) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

ALTER POLICY "saved_filters_admin_all" ON public.saved_filters
  USING (public.empresa_acessivel(empresa_id) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.empresa_acessivel(empresa_id) OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
