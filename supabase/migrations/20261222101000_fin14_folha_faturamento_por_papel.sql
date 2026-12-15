-- FIN-14 — folha de pagamento e faturamento mensal deixam de ser editáveis e
-- apagáveis por qualquer membro da empresa.
--
-- Aplicação ORIGINAL deste achado: PR claude/fix-folha-faturamento-acesso-*
-- (coordenador). Este arquivo existe apenas para não perder a parte FIN-14 que
-- estava misturada na branch copilot/fix-fin13-fin14-*; o texto abaixo é o
-- mesmo SQL. NÃO aplicar junto com a PR do coordenador — as versões de
-- migration são diferentes e as duas criam as mesmas policies (idempotente por
-- DROP POLICY IF EXISTS). Coordenação registrada no mural.

-- folha_pagamento e faturamento_mensal: sai o `FOR ALL` por empresa
-- ("Empresa-based access"), entra leitura e escrita restritas a admin e
-- financeiro, e DELETE negado a `authenticated`.
DO $blk$
DECLARE
  t text;
  v_papeis public.app_role[] := ARRAY['admin', 'financeiro']::public.app_role[];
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

