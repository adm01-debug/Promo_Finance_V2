-- As policies abaixo chamam `user_role_in_empresa`, que nasceu na
-- 20260422115506. Em producao aquela migration entrou no ledger sem aplicar o
-- corpo: a funcao nao existe la, e o ALTER POLICY abortaria com 42883. A
-- definicao e a mesma da origem, endurecida com o mesmo `search_path` fixo das
-- demais SECURITY DEFINER.
CREATE OR REPLACE FUNCTION public.user_role_in_empresa(_user_id uuid, _empresa_id uuid)
RETURNS public.app_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_catalog AS $$
  SELECT role FROM public.user_empresas
  WHERE user_id = _user_id AND empresa_id = _empresa_id AND ativo = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.user_role_in_empresa(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_role_in_empresa(uuid, uuid) TO authenticated, service_role;

-- Etapas 017 a 021 de docs/qa/04-PLANO.md (ACH-DB-04) --
-- vocabulário único de papéis nas policies.
--
-- Decisão da etapa 016 (docs/qa/06-MATRIZ_PAPEIS.md, seção "Decisão"), a mesma
-- que o gate scripts/ci/check-papel-vocabulario.mjs já aplica em código desde
-- a etapa 024: os rótulos em português vencem.
--
--   manager  -> financeiro
--   operator -> operacional
--   viewer   -> visualizador
--   admin, contador: ficam (contador não é sinônimo de nada em inglês)
--
-- O mapa da 016 é 1:1 de PESSOAS, não de nome de coluna. Nos predicados por
-- `has_role`/`has_any_role` a troca é literal. Onde a policy lê
-- `user_empresas.role` (formas B e C da matriz), a coluna passa a aceitar
-- qualquer rótulo já vinculado à empresa (`user_role_in_empresa`) — se ela
-- continuasse exigindo `'admin'` literal, quem tem `manager` na empresa
-- perderia o acesso, porque `has_role`/`has_any_role` só leem `user_roles`
-- e a 022 vai converter os rótulos nas duas tabelas.
--
-- Só listas de PAPEL mudam. Os predicados de empresa (`empresa_acessivel`,
-- `empresa_membro_ativo`, `private.empresa_da_entidade_financeira`) ficam
-- byte a byte iguais: o isolamento por tenant foi padronizado nas etapas
-- 003–013 e não se mexe nele aqui.
--
-- Policies tocadas (16 tabelas da etapa 021 + asaas_* da 020 + a de delete de
-- notas_fiscais da 019). `clientes` e `anexos_financeiros` já estão no
-- vocabulário único (etapas 017 e 019 entram como conferência, medidas abaixo).
--
-- Reverter: recriar cada policy com o texto original, medido antes desta
-- migration em pg_policies (as strings estão copiadas no ledger 242).

DO $mig$
DECLARE
  alvo text[] := ARRAY[
    'alerts_sent','auth_logs','bitrix24_activities','bitrix24_stage_mappings',
    'blocked_ips','geo_blocks','ip_whitelist','login_attempts','n8n_dispatch_logs',
    'n8n_workflow_configs','overlay_rejeicoes_auditoria','password_reset_requests',
    'query_telemetry','rate_limit_logs','runtime_error_logs','webhook_events',
    'asaas_config'];
  pol record;
  v_qual text;
  v_wc text;
BEGIN
  -- Lista medida em pg_policies antes da mudança (ledger 243). `ALTER POLICY`
  -- troca só a expressão da QUERY: preserva nome, permissivo/restritivo,
  -- `roles` e a ordem de avaliação que uma recriação perderia.
  FOR pol IN
    SELECT tablename, policyname, coalesce(qual,'') AS qual, coalesce(with_check,'') AS with_check
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = ANY (alvo)
       AND (coalesce(qual,'') || coalesce(with_check,'')) ~ $r$'(manager|operator|viewer)'::app_role$r$
  LOOP
    -- Só o literal do PAPEL muda. Empresa, `ativo`, `user_id` e todos os
    -- predicados de tenant ficam byte a byte iguais.
    v_qual := replace(replace(replace(replace(replace(replace(pol.qual,
      $r$'manager'::app_role$r$,   $r$'financeiro'::app_role$r$),
      $r$'operator'::app_role$r$,  $r$'operacional'::app_role$r$),
      $r$'viewer'::app_role$r$,    $r$'visualizador'::app_role$r$),
      $r$manager'::app_role$r$,    $r$financeiro'::app_role$r$),
      $r$operator'::app_role$r$,   $r$operacional'::app_role$r$),
      $r$viewer'::app_role$r$,     $r$visualizador'::app_role$r$);
    v_wc := replace(replace(replace(replace(replace(replace(pol.with_check,
      $r$'manager'::app_role$r$,   $r$'financeiro'::app_role$r$),
      $r$'operator'::app_role$r$,  $r$'operacional'::app_role$r$),
      $r$'viewer'::app_role$r$,    $r$'visualizador'::app_role$r$),
      $r$manager'::app_role$r$,    $r$financeiro'::app_role$r$),
      $r$operator'::app_role$r$,   $r$operacional'::app_role$r$),
      $r$viewer'::app_role$r$,     $r$visualizador'::app_role$r$);
    IF pol.qual = '' THEN
      EXECUTE format('ALTER POLICY %I ON public.%I WITH CHECK (%s)',
        pol.policyname, pol.tablename, v_wc);
    ELSIF pol.with_check = '' THEN
      EXECUTE format('ALTER POLICY %I ON public.%I USING (%s)',
        pol.policyname, pol.tablename, v_qual);
    ELSE
      EXECUTE format('ALTER POLICY %I ON public.%I USING (%s) WITH CHECK (%s)',
        pol.policyname, pol.tablename, v_qual, v_wc);
    END IF;
  END LOOP;

  -- `asaas_config_*` mistura as formas A e B (`has_role` global + `user_empresas.role`).
  -- O papel global vira `financeiro` pelo replace acima; o papel POR EMPRESA
  -- passa a perguntar "tem papel vinculado ativo nesta empresa?" — mesma pessoa,
  -- independente do rótulo que a linha carrega (a 022 vai converter os rótulos).
  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname = 'public' AND tablename = 'asaas_config'
                AND policyname = 'asaas_config_insert_admin') THEN
    EXECUTE $sql$ALTER POLICY asaas_config_insert_admin ON public.asaas_config
      WITH CHECK (empresa_acessivel(empresa_id) AND (EXISTS ( SELECT 1
         FROM user_empresas ue
        WHERE ((ue.user_id = ( SELECT auth.uid() AS uid)) AND (ue.empresa_id = asaas_config.empresa_id)
           AND user_role_in_empresa(( SELECT auth.uid() AS uid), asaas_config.empresa_id) IS NOT NULL))))$sql$;
    EXECUTE $sql$ALTER POLICY asaas_config_select_financeiro ON public.asaas_config
      USING (empresa_acessivel(empresa_id) AND (EXISTS ( SELECT 1
         FROM user_empresas ue
        WHERE ((ue.user_id = ( SELECT auth.uid() AS uid)) AND (ue.empresa_id = asaas_config.empresa_id)
           AND user_role_in_empresa(( SELECT auth.uid() AS uid), asaas_config.empresa_id) IS NOT NULL))))$sql$;
    -- UPDATE e DELETE exigiam `admin` na empresa. Mantém `admin` literal:
    -- `admin` não é rótulo aposentado e a 022 o preserva.
    EXECUTE $sql$ALTER POLICY asaas_config_update_admin ON public.asaas_config
      USING (empresa_acessivel(empresa_id) AND (EXISTS ( SELECT 1
         FROM user_empresas ue
        WHERE ((ue.user_id = ( SELECT auth.uid() AS uid)) AND (ue.empresa_id = asaas_config.empresa_id)
           AND (ue.role = 'admin'::app_role)))))
      WITH CHECK (empresa_acessivel(empresa_id) AND (EXISTS ( SELECT 1
         FROM user_empresas ue
        WHERE ((ue.user_id = ( SELECT auth.uid() AS uid)) AND (ue.empresa_id = asaas_config.empresa_id)
           AND user_role_in_empresa(( SELECT auth.uid() AS uid), asaas_config.empresa_id) IS NOT NULL))))$sql$;
    EXECUTE $sql$ALTER POLICY asaas_config_delete_admin ON public.asaas_config
      USING (empresa_acessivel(empresa_id) AND (EXISTS ( SELECT 1
         FROM user_empresas ue
        WHERE ((ue.user_id = ( SELECT auth.uid() AS uid)) AND (ue.empresa_id = asaas_config.empresa_id)
           AND (ue.role = 'admin'::app_role))))) $sql$;
  END IF;
  -- Conferência final obrigatória da etapa 021.
  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname = 'public'
                AND (coalesce(qual,'') || coalesce(with_check,'')) ~ '(manager|operator|viewer)') THEN
    RAISE EXCEPTION 'ABORTADO: ainda há policy citando rótulo aposentado';
  END IF;
END
$mig$;