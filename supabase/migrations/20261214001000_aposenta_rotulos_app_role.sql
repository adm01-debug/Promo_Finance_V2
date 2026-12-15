-- Etapa 022 · Aposenta os rotulos mortos do enum app_role (ACH-DB-04)
--
-- Decisao do dono (etapa 016, docs/qa/06-MATRIZ_PAPEIS.md secao "Decisao"):
-- o vocabulario em portugues vence e o mapa e 1:1 de pessoas ->
-- manager = financeiro, operator = operacional, viewer = visualizador.
-- admin e contador ficam.
--
-- Medicao em producao (2026-12-14, Management API):
--   enum app_role = admin, manager, operator, viewer, financeiro,
--                   operacional, visualizador, contador
--   user_empresas   : admin 2, visualizador 1
--   user_roles      : admin 2, visualizador 1
--   role_permissions: admin 1
--   sso_providers   : financeiro 1, visualizador 2, operacional 1
--   scim_tokens     : 0 linhas
--   sso_user_groups : 0 linhas
--   => nenhuma linha usa manager/operator/viewer: a conversao e no-op.
--   user_roles.role tem DEFAULT 'viewer'::app_role, que precisa mudar para
--   'visualizador' antes da trava.
--
-- Por que NAO recriar o tipo (o caminho "criar tipo novo + ALTER COLUMN"):
--   medido com pg_depend: 377 policies expressam o papel como
--   `'admin'::app_role` / `has_role(..., 'financeiro'::app_role)` dentro do
--   `qual`/`with_check`, e a expressao guarda um Const com o OID do enum.
--   Trocar o tipo obriga a dropar e recriar as 377 policies (e qualquer
--   objeto que as referencie) numa janela com as tabelas travadas — risco
--   desproporcional ao ganho, que e apenas "o valor nao pode mais ser
--   gravado". O CHECK abaixo entrega exatamente esse efeito, e a etapa 024
--   (`scripts/ci/check-papel-vocabulario.mjs`) impede que rotulo aposentado
--   volte por codigo ou migration nova. Reavaliar recriacao do tipo so se o
--   Postgres passar a suportar `ALTER TYPE ... DROP VALUE`.
--
-- Reversao: `ALTER TABLE ... DROP CONSTRAINT chk_<tabela>_papel_canonico`
-- nas seis tabelas. Nao ha perda de dado: o CHECK so restringe valor novo.

-- O DEFAULT precisa apontar para rotulo canonico antes do CHECK existir,
-- senao todo INSERT sem role explicito viola a constraint.
ALTER TABLE public.user_roles ALTER COLUMN role SET DEFAULT 'visualizador'::public.app_role;

DO $guarda$
DECLARE
  v_sobras text;
  v_default text;
BEGIN
  SELECT string_agg(t || '.' || c || ' = ' || qtd, '; ')
    INTO v_sobras
    FROM (
      SELECT 'user_empresas' t, 'role' c, count(*) qtd FROM public.user_empresas
        WHERE role::text IN ('manager','operator','viewer')
      UNION ALL
      SELECT 'user_roles', 'role', count(*) FROM public.user_roles
        WHERE role::text IN ('manager','operator','viewer')
      UNION ALL
      SELECT 'role_permissions', 'role', count(*) FROM public.role_permissions
        WHERE role::text IN ('manager','operator','viewer')
      UNION ALL
      SELECT 'sso_providers', 'default_role', count(*) FROM public.sso_providers
        WHERE default_role::text IN ('manager','operator','viewer')
      UNION ALL
      SELECT 'scim_tokens', 'default_role', count(*) FROM public.scim_tokens
        WHERE default_role::text IN ('manager','operator','viewer')
      UNION ALL
      SELECT 'sso_user_groups', 'matched_role', count(*) FROM public.sso_user_groups
        WHERE matched_role::text IN ('manager','operator','viewer')
    ) s
   WHERE qtd > 0;

  IF v_sobras IS NOT NULL THEN
    RAISE EXCEPTION 'Etapa 022 abortada: ainda ha rotulo aposentado em uso -> %', v_sobras;
  END IF;

  SELECT pg_get_expr(d.adbin, d.adrelid)
    INTO v_default
    FROM pg_attrdef d
    JOIN pg_attribute a ON a.attrelid = d.adrelid AND a.attnum = d.adnum
   WHERE d.adrelid = 'public.user_roles'::regclass
     AND a.attname = 'role';

  IF position('viewer' in coalesce(v_default, '')) > 0 THEN
    RAISE EXCEPTION 'Etapa 022 abortada: user_roles.role ainda tem DEFAULT viewer (%)', v_default;
  END IF;
END
$guarda$;

ALTER TABLE public.user_empresas
  ADD CONSTRAINT chk_user_empresas_papel_canonico
  CHECK (role IN ('admin','financeiro','operacional','visualizador','contador')) NOT VALID;

ALTER TABLE public.user_roles
  ADD CONSTRAINT chk_user_roles_papel_canonico
  CHECK (role IN ('admin','financeiro','operacional','visualizador','contador')) NOT VALID;

ALTER TABLE public.role_permissions
  ADD CONSTRAINT chk_role_permissions_papel_canonico
  CHECK (role IN ('admin','financeiro','operacional','visualizador','contador')) NOT VALID;

ALTER TABLE public.sso_providers
  ADD CONSTRAINT chk_sso_providers_papel_canonico
  CHECK (default_role IN ('admin','financeiro','operacional','visualizador','contador')) NOT VALID;

ALTER TABLE public.scim_tokens
  ADD CONSTRAINT chk_scim_tokens_papel_canonico
  CHECK (default_role IS NULL OR default_role IN ('admin','financeiro','operacional','visualizador','contador')) NOT VALID;

ALTER TABLE public.sso_user_groups
  ADD CONSTRAINT chk_sso_user_groups_papel_canonico
  CHECK (matched_role IS NULL OR matched_role IN ('admin','financeiro','operacional','visualizador','contador')) NOT VALID;

ALTER TABLE public.user_empresas    VALIDATE CONSTRAINT chk_user_empresas_papel_canonico;
ALTER TABLE public.user_roles       VALIDATE CONSTRAINT chk_user_roles_papel_canonico;
ALTER TABLE public.role_permissions VALIDATE CONSTRAINT chk_role_permissions_papel_canonico;
ALTER TABLE public.sso_providers    VALIDATE CONSTRAINT chk_sso_providers_papel_canonico;
ALTER TABLE public.scim_tokens      VALIDATE CONSTRAINT chk_scim_tokens_papel_canonico;
ALTER TABLE public.sso_user_groups  VALIDATE CONSTRAINT chk_sso_user_groups_papel_canonico;

COMMENT ON CONSTRAINT chk_user_roles_papel_canonico ON public.user_roles IS
  'Etapa 022: rotulos aposentados (manager/operator/viewer) nao podem ser gravados. Vocabulario canonico em docs/qa/06-MATRIZ_PAPEIS.md.';