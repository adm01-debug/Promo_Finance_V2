-- 20261214180000_remove_funcoes_superadas_sem_chamador.sql
-- Continuacao da etapa 048 (20261204140000_revoke_lockout_rpcs_sem_chamador.sql):
-- cinco funcoes que a cadeia cria, que NINGUEM chama e que a producao JA NAO TEM.
--
-- PROBLEMA. Medido em 09/12/2026 contra producao:
--   * `pg_proc` nao tem nenhuma das cinco. As migrations que as criam estao
--     todas no ledger `supabase_migrations.schema_migrations` (003,
--     20260421115922, 20260421125350), logo elas foram criadas e depois
--     removidas a mao, fora da cadeia. O repositorio nunca registrou o DROP.
--   * Cada uma aparece em UM unico arquivo do repositorio: a propria migration
--     que a define. Zero chamadas em `src/`, `supabase/functions/`, `scripts/`,
--     `tests/` e zero referencias nas demais migrations (nenhuma policy as usa).
--   * Resultado: todo banco reconstruido da cadeia (preview, CI, ensaio de
--     restauracao) nasce diferente da producao em cinco funcoes -- e duas delas
--     sao superficie de ataque que a producao ja fechou:
--
--     `registrar_tentativa_sso(...)`  SECURITY DEFINER, GRANT EXECUTE a
--       authenticated E anon, sem nenhuma verificacao interna. Insere linha
--       arbitraria em `sso_login_attempts` com provider_id, email, success, ip
--       e user_agent vindos do chamador: qualquer anonimo envenena a auditoria
--       de SSO sem limite. O proprio arquivo que a criou derrubou a policy
--       "Sistema insere tentativas SSO" para forcar a escrita por aqui -- a
--       intencao era boa, a superficie ficou aberta. Nao esta em
--       scripts/integrity/baseline/allowed-secdef-exec.json (lista `anon` tem
--       2 nomes), logo o portao #28 reprovaria o banco reconstruido.
--
--     `has_role_in_empresa(uuid, uuid, app_role)`  SECURITY DEFINER, STABLE, le
--       `user_empresas` ignorando RLS e SEM REVOKE: EXECUTE fica em PUBLIC.
--       Oraculo do mesmo tipo que a etapa 048 fechou -- qualquer um descobre o
--       papel de qualquer usuario em qualquer empresa.
--
-- POR QUE NAO E PERDA DE TRABALHO. Cada uma tem sucessora viva, medida:
--   * `has_role_in_empresa`            -> em producao existe
--     `user_role_in_empresa(_user_id, _empresa_id)` (criada no dia seguinte,
--     20260422115506) e as policies usam o par `has_role(uid, papel) AND
--     empresa_acessivel(empresa_id)`: 433 ocorrencias de has_role e 132 das 140
--     tabelas com empresa_id citando empresa. Mesma semantica, decomposta.
--   * `registrar_tentativa_sso`        -> `log_sso_onboarding_event`, tambem
--     SECURITY DEFINER mas com whitelist de event_type no banco, usada por
--     `useSsoOnboardingAudit.ts` e `src/lib/sso-slo-audit.ts`.
--   * `get_dashboard_stats`            -> `useDashboardKPIs` + as RPCs
--     `totais_contas_pagar`/`totais_contas_receber` (`useTotaisFinanceiros`),
--     que somam no banco, respeitam empresa e nao sofrem o teto de 1000 linhas.
--   * `mark_conta_pagar_as_paid` e `mark_conta_receber_as_received` -> o fluxo
--     vivo de `useContasPagarLogic`/`useContasReceber`, que passa pelos
--     gatilhos de alcada e de parcela liberada (RN-34). As duas funcoes do
--     Lovable escreviam `status='pago'` direto, sem nada disso.
--
-- As cinco sao do modelo de usuario unico do Lovable (003_seed_data.sql,
-- 30/07/2026) e das primeiras semanas do multiempresa (21/04/2026). O desenho
-- fica registrado nos arquivos originais, que seguem versionados.
--
-- O bloco e idempotente e varre por NOME, resolvendo a assinatura real pelo
-- catalogo: em producao nao acha nada e nao faz nada; em banco reconstruido
-- remove as cinco. Reaplicar nao muda nada.
--
-- Reverter: reaplicar os CREATE FUNCTION de 003_seed_data.sql (linhas 176-230),
-- 20260421115922 (linhas 5-35) e 20260421125350 (linhas 36-44).

DO $$
DECLARE
  r record;
  superadas text[] := ARRAY[
    'registrar_tentativa_sso',
    'has_role_in_empresa',
    'get_dashboard_stats',
    'mark_conta_pagar_as_paid',
    'mark_conta_receber_as_received'
  ];
  removidas integer := 0;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure::text AS assinatura
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.prokind = 'f'
       AND p.proname = ANY (superadas)
  LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s', r.assinatura);
    removidas := removidas + 1;
    RAISE NOTICE 'funcao superada removida: %', r.assinatura;
  END LOOP;

  IF removidas = 0 THEN
    RAISE NOTICE 'nenhuma das 5 funcoes superadas existia neste banco (esperado em producao)';
  END IF;
END
$$;
