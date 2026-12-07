-- 20261204170000_notas_fiscais_ocr_e_fechamentos_sem_profiles.sql
-- Etapa 050 do plano de QA (ACH-RLS-06).
--
-- PROBLEMA: quatro policies de produção (pg_policies, 2026-12-04) decidiam
-- pertencimento e papel lendo `profiles`, dialeto que não existe mais:
--   notas_fiscais_ocr_select_own / fechamentos_tributarios_select_own
--     empresa_id IN (SELECT profiles.empresa_id …) OR EXISTS (… profiles.role IN ('admin','super_admin'))
--   notas_fiscais_ocr_all_admin / fechamentos_tributarios_all_admin  (cmd = ALL)
--     EXISTS (… profiles.role IN ('admin','super_admin')) — sem predicado de empresa nenhum
-- As policies permissivas somam em OR: enquanto o ramo `profiles.role` existir, o
-- isolamento das outras policies dessas tabelas não restringe nada, e o ramo `ALL`
-- dá leitura cruzada de TODAS as empresas.
--
-- MEDIÇÃO PRÉVIA (2026-12-04): `profiles.role` = visualizador 1, admin 2 — nenhum
-- `super_admin`; 1 usuário com `profiles.empresa_id` divergente de `user_empresas`.
-- Como `super_admin` não tem linha, a troca não tira acesso de ninguém por papel.
--
-- AÇÃO: as duas `*_select_own` são removidas (a `fechamentos_select` e a
-- `notas_fiscais_ocr_select` já dão a mesma leitura com `empresa_acessivel`); as
-- duas `*_all_admin` são recriadas com o predicado canônico de
-- `20260902210000_fix_rls_cross_tenant_leak_grupo_b1.sql` (bitrix_field_mappings).
--
-- EFEITO ACEITO: admin perde a leitura cruzada entre empresas que o ramo de
-- `profiles.role` dava — é o isolamento por empresa_id pretendido.
--
-- Reverter: as duas `*_select_own` com o texto atual e as duas `*_all_admin` com
-- `USING/WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid()
-- AND profiles.role = ANY (ARRAY['admin','super_admin'])))`, transcritos no corpo da PR.

DROP POLICY IF EXISTS notas_fiscais_ocr_select_own ON public.notas_fiscais_ocr;
DROP POLICY IF EXISTS notas_fiscais_ocr_all_admin ON public.notas_fiscais_ocr;
DROP POLICY IF EXISTS fechamentos_tributarios_select_own ON public.fechamentos_tributarios;
DROP POLICY IF EXISTS fechamentos_tributarios_all_admin ON public.fechamentos_tributarios;

CREATE POLICY notas_fiscais_ocr_all_admin
  ON public.notas_fiscais_ocr
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.empresa_acessivel(empresa_id))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.empresa_acessivel(empresa_id));

CREATE POLICY fechamentos_tributarios_all_admin
  ON public.fechamentos_tributarios
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.empresa_acessivel(empresa_id))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.empresa_acessivel(empresa_id));