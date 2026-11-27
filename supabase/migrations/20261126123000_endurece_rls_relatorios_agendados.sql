-- Endurece as duas policies legadas de relatorios_tributarios_agendados que davam
-- acesso a QUALQUER empresa apenas por profiles.role = 'admin'/'super_admin':
--
-- * `relatorios_tributarios_agendados_all_admin` (recriada em
--   20260825230000_initplan_rls_e67.sql:715) e PERMISSIVE FOR ALL, entao um admin
--   podia gravar agendamento de empresa a que nao esta vinculado, com
--   destinatarios arbitrarios; o cron envia o PDF daquela empresa por e-mail
--   (achado vermelho do Devin na PR #572).
-- * `relatorios_tributarios_agendados_select_own` (mesma migracao, linha 720) tem
--   o mesmo `OR` sem escopo na leitura, entao o admin lia agendamentos (e os
--   e-mails de destinatarios) de todas as empresas.
--
-- Como policies permissivas se somam por OR, as duas anulavam o
-- `empresa_acessivel(empresa_id)` das policies rel_trib_agend_*. Aqui os dois
-- sinais de admin que o repo ja usa (user_roles/app_role via `empresa_acessivel`
-- e profiles.role) continuam valendo, mas sempre presos a empresa do proprio
-- perfil, igual ao resto do sistema.
DROP POLICY IF EXISTS relatorios_tributarios_agendados_all_admin ON public.relatorios_tributarios_agendados;
CREATE POLICY relatorios_tributarios_agendados_all_admin ON public.relatorios_tributarios_agendados
  AS PERMISSIVE FOR ALL TO authenticated
  USING (
    public.empresa_acessivel(empresa_id)
    OR empresa_id IN (
      SELECT p.empresa_id
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = ANY (ARRAY['admin'::text, 'super_admin'::text])
    )
  )
  WITH CHECK (
    public.empresa_acessivel(empresa_id)
    OR empresa_id IN (
      SELECT p.empresa_id
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = ANY (ARRAY['admin'::text, 'super_admin'::text])
    )
  );

DROP POLICY IF EXISTS relatorios_tributarios_agendados_select_own ON public.relatorios_tributarios_agendados;
CREATE POLICY relatorios_tributarios_agendados_select_own ON public.relatorios_tributarios_agendados
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    empresa_id IN (
      SELECT p.empresa_id
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
    )
    OR empresa_id IN (
      SELECT p.empresa_id
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = ANY (ARRAY['admin'::text, 'super_admin'::text])
    )
  );

DO $verificacao$
DECLARE
  _nome text;
  _stmt text;
BEGIN
  FOREACH _nome IN ARRAY ARRAY[
    'relatorios_tributarios_agendados_all_admin',
    'relatorios_tributarios_agendados_select_own'
  ]
  LOOP
    _stmt := NULL;
    SELECT coalesce(qual, '') || ' ' || coalesce(with_check, '') INTO _stmt
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'relatorios_tributarios_agendados'
      AND policyname = _nome;

    IF _stmt IS NULL THEN
      RAISE EXCEPTION 'policy % nao existe apos a migracao', _nome;
    END IF;

    -- Sem `empresa_id` na expressao a policy volta a valer para qualquer empresa.
    IF _stmt NOT LIKE '%empresa_id%' THEN
      RAISE EXCEPTION 'policy % ficou sem escopo de empresa: %', _nome, _stmt;
    END IF;
  END LOOP;
END
$verificacao$;
