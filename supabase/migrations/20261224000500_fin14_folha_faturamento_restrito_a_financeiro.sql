-- ============================================================
-- FIN-14 — folha_pagamento e faturamento_mensal: fim do FOR ALL por empresa
-- ------------------------------------------------------------
-- Absorve a parte FIN-14 da branch
-- copilot/fix-fin13-fin14-politicas-retidas-261215-1420 (a FIN-13 já está
-- na main em 20261222100000_fin13_arquivada_em_vez_de_apagada.sql).
--
-- Causa: as duas tabelas carregavam a policy "Empresa-based access"
-- (FOR ALL TO authenticated USING empresa_id IN user_empresas). Qualquer
-- membro ativo da empresa lia, alterava e APAGAVA salário e faturamento.
-- Aqui a leitura passa a exigir admin ou financeiro, a escrita idem e o
-- DELETE fica negado a `authenticated` (dado de folha não se apaga pela API).
-- service_role mantém acesso total: é por ele que roda a rotina de fechamento.
-- ============================================================

DO $blk$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['folha_pagamento', 'faturamento_mensal']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Empresa-based access', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_select_financeiro', t);
    EXECUTE format($f$
      CREATE POLICY %I ON public.%I
        FOR SELECT TO authenticated
        USING (
          public.empresa_acessivel(empresa_id)
          AND (
            public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
            OR public.has_role((SELECT auth.uid()), 'financeiro'::public.app_role)
          )
        )
    $f$, t || '_select_financeiro', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_write_financeiro', t);
    EXECUTE format($f$
      CREATE POLICY %I ON public.%I
        FOR ALL TO authenticated
        USING (
          public.empresa_acessivel(empresa_id)
          AND (
            public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
            OR public.has_role((SELECT auth.uid()), 'financeiro'::public.app_role)
          )
        )
        WITH CHECK (
          public.empresa_acessivel(empresa_id)
          AND (
            public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
            OR public.has_role((SELECT auth.uid()), 'financeiro'::public.app_role)
          )
        )
    $f$, t || '_write_financeiro', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_sem_delete', t);
    EXECUTE format($f$
      CREATE POLICY %I ON public.%I
        AS RESTRICTIVE FOR DELETE TO authenticated
        USING (false)
    $f$, t || '_sem_delete', t);

    EXECUTE format('REVOKE DELETE ON public.%I FROM authenticated, anon', t);
    EXECUTE format('REVOKE UPDATE ON public.%I FROM anon', t);
    EXECUTE format('REVOKE INSERT ON public.%I FROM anon', t);
    EXECUTE format('REVOKE SELECT ON public.%I FROM anon', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END
$blk$;