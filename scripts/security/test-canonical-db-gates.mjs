#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const EXPECTED_PROJECT_REF = "bwwbeyolnnzppeuhgkcd";

export const REQUIRED_MIGRATIONS = Object.freeze([
  "20260826010000",
  "20260826020000",
  "20260826030000",
  "20260826040000",
  "20260826050000",
  "20260912100000",
]);

export const EXPECTED_FUNCTION_PRIVILEGES = Object.freeze([
  { functionName: "public.exec_sql(sql text)", expected: freezeMatrix() },
  { functionName: "public.capture_pg_stat_statements_baseline(p_label text)", expected: freezeMatrix() },
  { functionName: "public.capture_slow_queries(threshold_ms numeric)", expected: freezeMatrix() },
  { functionName: "public.monitor_table_bloat()", expected: freezeMatrix() },
  { functionName: "public.snapshot_table_bloat()", expected: freezeMatrix() },
  { functionName: "public.refresh_performance_alerts_weekly()", expected: freezeMatrix() },
  { functionName: "public.sefaz_run_observability_checks()", expected: freezeMatrix() },
  {
    functionName:
      "public.nfe_apply_manifestacao(p_chave text, p_tipo_evento text, p_codigo_evento text, p_sequencial integer, p_data_evento timestamp with time zone, p_protocolo text, p_justificativa text, p_status_retorno text, p_motivo_retorno text, p_novo_status nfe_manifestacao_status, p_raw jsonb)",
    expected: freezeMatrix(),
  },
  {
    functionName: "public.nfe_create_conta_pagar_from_nfe(p_nfe_id uuid, p_data_vencimento date, p_categoria_id uuid)",
    expected: freezeMatrix(),
  },
  { functionName: "public.nfe_link_conta_pagar(p_nfe_id uuid, p_conta_pagar_id uuid)", expected: freezeMatrix() },
  { functionName: "public.nfe_suggest_contas_pagar(p_nfe_id uuid)", expected: freezeMatrix() },
  { functionName: "public.nfe_unlink_conta_pagar(p_nfe_id uuid)", expected: freezeMatrix() },
  // confirmar_conciliacao(6 args) foi removida de propósito por
  // 20260902170000_fix_rpcs_security_definer_sem_escopo.sql (SECURITY DEFINER
  // sem escopo de empresa); não deve existir no canônico.
  {
    functionName:
      "public.confirmar_conciliacao_manual(p_transacao_id uuid, p_conta_pagar_id uuid, p_conta_receber_id uuid, p_ajuste_centavos numeric)",
    expected: freezeMatrix(),
  },
  {
    functionName: "public.desfazer_conciliacao(p_conciliacao_id uuid, p_transacao_id uuid, p_user_id uuid)",
    expected: freezeMatrix(),
  },
  { functionName: "public.desfazer_conciliacao_manual(p_transacao_id uuid)", expected: freezeMatrix() },
  {
    functionName:
      "public.generate_reconciliation_suggestions(p_empresa_id uuid, p_transaction_date date, p_transaction_value numeric, p_transaction_id uuid)",
    expected: freezeMatrix(),
  },
  {
    functionName: "public.get_acessos_suspeitos(_horas integer, _somente_abertos boolean)",
    // Painel administrativo: o corpo da RPC valida has_role(auth.uid(), 'admin').
    // A ACL precisa permitir a chamada autenticada, mas nunca anon/PUBLIC.
    expected: freezeAdminClientMatrix(),
  },
  {
    functionName: "public.get_integrity_alerts(p_limit integer, p_incluir_resolvidos boolean)",
    // Painel administrativo: o corpo da RPC valida has_role(auth.uid(), 'admin').
    // A ACL precisa permitir a chamada autenticada, mas nunca anon/PUBLIC.
    expected: freezeAdminClientMatrix(),
  },
]);

export const EXPECTED_FIXED_POLICIES = Object.freeze([
  {
    tableName: "kpis_operacionais",
    policyName: "kpis_operacionais_owner",
    cmd: "ALL",
    rolesCsv: "authenticated",
    qualMustInclude: ["user_id = auth.uid()"],
    withCheckMustInclude: ["user_id = auth.uid()"],
  },
  {
    tableName: "scim_setup_checklist",
    policyName: "scim_checklist_own",
    cmd: "ALL",
    rolesCsv: "authenticated",
    qualMustInclude: ["user_id = auth.uid()"],
    withCheckMustInclude: ["user_id = auth.uid()"],
  },
  {
    tableName: "simulacao_tributos_detalhados",
    policyName: "sim_trib_acesso",
    cmd: "ALL",
    rolesCsv: "authenticated",
    qualMustInclude: ["simulacoes", "empresa_acessivel", "simulacao_id"],
    withCheckMustInclude: ["simulacoes", "empresa_acessivel", "simulacao_id"],
  },
  {
    tableName: "sso_sandbox_runs",
    policyName: "sso_sandbox_runs_admin",
    cmd: "ALL",
    rolesCsv: "authenticated",
    qualMustInclude: ["has_role(auth.uid(),'admin'::app_role)"],
    withCheckMustInclude: ["has_role(auth.uid(),'admin'::app_role)", "created_by = auth.uid()"],
  },
]);

export const ALLOWED_LITERAL_TRUE_POLICIES = Object.freeze([
  allowPolicy("allowed_countries", "Public read", "SELECT", "authenticated"),
  allowPolicy("aliquotas_interestaduais", "aliq_inter_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("aliquotas_internas_uf", "aliq_internas_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("aliquotas_iss_municipal", "aliq_iss_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("benchmarks_setoriais", "benchmarks_select", "SELECT", "authenticated"),
  allowPolicy("beneficios_fiscais", "beneficios_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("bitrix_oauth_tokens", "bitrix_oauth_tokens_service_role_only", "ALL", "service_role"),
  allowPolicy("bling_tokens", "bling_tokens_service_role_only", "ALL", "service_role"),
  allowPolicy("ci_security_gate_events", "Service role manages CI security gate events", "ALL", "service_role"),
  allowPolicy("cnaes", "cnaes_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("cnpja_cache", "cnpja_cache_service_role_only", "ALL", "service_role"),
  allowPolicy("estrategias_elisao", "estrategias_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("estrategias_elisao_catalogo", "estrategias_elisao_catalogo_select", "SELECT", "authenticated"),
  allowPolicy("faixas_simples_nacional", "faixas_simples_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("frontend_error_logs", "frontend_error_anon_insert", "INSERT", "anon"),
  allowPolicy("integrity_alerts", "integrity_alerts_service_all", "ALL", "service_role"),
  allowPolicy("itens_lista_iss", "itens_iss_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("ncms", "ncms_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("protocolos_st", "protocolos_st_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("protocolos_st_ncms", "protocolos_st_ncms_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("protocolos_st_ufs", "protocolos_st_ufs_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("ufs", "ufs_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("elisao_regras_creditos", "regras_creditos_leitura", "SELECT", "authenticated"),
  allowPolicy("asaas_payment_links", "Service role full access asaas_payment_links", "ALL", "service_role"),
  allowPolicy("catalogo_cclasstrib", "catalogo_cclasstrib_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("catalogo_cclasstrib", "catalogo_cclasstrib_service_role_all", "ALL", "service_role"),
  allowPolicy("catalogo_ncm", "catalogo_ncm_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("catalogo_ncm", "catalogo_ncm_service_role_all", "ALL", "service_role"),
  allowPolicy("catalogo_nbs", "catalogo_nbs_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("catalogo_nbs", "catalogo_nbs_service_role_all", "ALL", "service_role"),
  allowPolicy("catalogo_aliquota_referencia", "catalogo_aliquota_referencia_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("catalogo_aliquota_referencia", "catalogo_aliquota_referencia_service_role_all", "ALL", "service_role"),
  allowPolicy("catalogo_fundamentacao", "catalogo_fundamentacao_select_authenticated", "SELECT", "authenticated"),
  allowPolicy("catalogo_fundamentacao", "catalogo_fundamentacao_service_role_all", "ALL", "service_role"),
]);

// Gate da etapa 042: uma policy de escrita sem papel ao lado de outra policy de
// escrita COM papel anula a exigência de papel (PERMISSIVE soma em OR). Cada
// entrada abaixo é um par tabela|policy com papel frouxo que hoje convive com
// irmã que exige papel — é o padrão que produziu o ACH-RLS-01. A lista nasce
// com o estado real medido em produção (29 tabelas, 2026-12-04); só diminui.
export const ALLOWED_WRITE_WITHOUT_ROLE_POLICIES = Object.freeze([
  allowPolicy("asaas_config", "asaas_config_delete_admin", "DELETE", "authenticated"),
  allowPolicy("asaas_config", "asaas_config_insert_admin", "INSERT", "authenticated"),
  allowPolicy("asaas_config", "asaas_config_update_admin", "UPDATE", "authenticated"),
  allowPolicy("boletos", "Owner manage boletos", "ALL", "authenticated"),
  allowPolicy("clientes", "clientes_grupo_update", "UPDATE", "authenticated"),
  allowPolicy("clientes", "clientes_owner_insert", "INSERT", "authenticated"),
  allowPolicy("clientes", "clientes_tenant_delete", "DELETE", "authenticated"),
  allowPolicy("clientes", "clientes_tenant_insert", "INSERT", "authenticated"),
  allowPolicy("clientes", "clientes_tenant_update", "UPDATE", "authenticated"),
  allowPolicy("conciliacoes", "conciliacoes_owner_all", "ALL", "authenticated"),
  allowPolicy("configuracoes_duplicidade", "Empresa-based access", "ALL", "authenticated"),
  allowPolicy("conformidade_snapshots", "conformidade_snapshots_empresa_insert", "INSERT", "authenticated"),
  allowPolicy("conformidade_snapshots", "conformidade_snapshots_empresa_update", "UPDATE", "authenticated"),
  allowPolicy("elisao_creditos_auditoria", "creditos_auditoria_insert", "INSERT", "authenticated"),
  allowPolicy("elisao_regras_creditos", "elisao_regras_creditos_admin", "ALL", "authenticated"),
  allowPolicy("email_verifications", "Users can insert own verifications", "INSERT", "authenticated"),
  allowPolicy("empresas", "Owner manage empresas", "ALL", "authenticated"),
  allowPolicy("entregas_obrigacoes", "entregas_obrigacoes_admin_all", "ALL", "authenticated"),
  allowPolicy("entregas_obrigacoes", "entregas_obrigacoes_empresa_insert", "INSERT", "authenticated"),
  allowPolicy("entregas_obrigacoes", "entregas_obrigacoes_empresa_update", "UPDATE", "authenticated"),
  allowPolicy("fechamentos_tributarios", "fechamentos_tributarios_all_admin", "ALL", "authenticated"),
  allowPolicy("historico_analises_preditivas", "hap_user_insert", "INSERT", "authenticated"),
  allowPolicy("mfa_sessions", "Users can manage own MFA sessions", "ALL", "authenticated"),
  allowPolicy("new_device_alerts", "Users can insert their device alerts", "INSERT", "authenticated"),
  allowPolicy("notas_fiscais_ocr", "notas_fiscais_ocr_all_admin", "ALL", "authenticated"),
  allowPolicy("organizacoes", "organizacoes_insert_proprio", "INSERT", "authenticated"),
  allowPolicy("pagamentos_recorrentes", "Usuários podem criar pagamentos recorrentes", "INSERT", "authenticated"),
  allowPolicy("password_reset_requests", "Users can request own password reset", "INSERT", "authenticated"),
  allowPolicy("password_reset_tokens", "Authenticated can insert own reset tokens", "INSERT", "authenticated"),
  allowPolicy("profiles", "Users can update own profile", "UPDATE", "authenticated"),
  allowPolicy("regimes_simulados", "regimes_simulados_empresa_insert", "INSERT", "authenticated"),
  allowPolicy("runtime_error_logs", "Authenticated can insert error logs", "INSERT", "authenticated"),
  allowPolicy("sped_contabil_arquivos", "sped_arquivos_insert", "INSERT", "authenticated"),
  allowPolicy("split_payment_transacoes", "split_payment_empresa_insert", "INSERT", "authenticated"),
  allowPolicy("split_payment_transacoes", "split_payment_empresa_update", "UPDATE", "authenticated"),
  allowPolicy("ufs", "admin_all", "ALL", "authenticated"),
  allowPolicy("user_devices", "Users can insert their devices", "INSERT", "authenticated"),
  allowPolicy("user_devices", "Users can manage own devices", "ALL", "authenticated"),
  allowPolicy("user_passkeys", "Users can delete own passkeys", "DELETE", "authenticated"),
  allowPolicy("user_passkeys", "Users can insert own passkeys", "INSERT", "authenticated"),
  allowPolicy("user_passkeys", "Users can update own passkeys", "UPDATE", "authenticated"),
  allowPolicy("webauthn_challenges", "Authenticated can create challenges", "INSERT", "authenticated"),
  allowPolicy("webauthn_challenges", "Users can insert their challenges", "INSERT", "authenticated"),
  allowPolicy("webauthn_challenges", "Users can update their challenges", "UPDATE", "authenticated"),
]);
export const ALLOWED_ANON_WRITE_GRANTS = Object.freeze([
  Object.freeze({ tableName: "frontend_error_logs", grantee: "anon", privilegeType: "INSERT" }),
]);

const READ_ONLY_ENDPOINT = "https://api.supabase.com/v1/projects";

function freezeMatrix() {
  return Object.freeze({
    anon: false,
    authenticated: false,
    service_role: true,
    PUBLIC: false,
  });
}

function freezeAdminClientMatrix() {
  return Object.freeze({
    anon: false,
    authenticated: true,
    service_role: true,
    PUBLIC: false,
  });
}

function allowPolicy(tableName, policyName, cmd, rolesCsv) {
  return Object.freeze({ tableName, policyName, cmd, rolesCsv });
}

export function readEnv(env = process.env) {
  const accessToken = env.SUPABASE_ACCESS_TOKEN;
  const projectRef = env.SUPABASE_PROJECT_REF;

  if (!accessToken) {
    throw new Error("SUPABASE_ACCESS_TOKEN ausente.");
  }

  if (!projectRef) {
    throw new Error("SUPABASE_PROJECT_REF ausente.");
  }

  if (projectRef !== EXPECTED_PROJECT_REF) {
    throw new Error(
      `Projeto incorreto para o gate canônico: esperado ${EXPECTED_PROJECT_REF}, recebido ${projectRef}.`,
    );
  }

  return { accessToken, projectRef };
}

export function normalizeExpression(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/"/g, "")
    .replace(/\s+/g, "");
}

export function normalizeRolesCsv(value) {
  return String(value ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .sort()
    .join(",");
}

/**
 * Versões de migration ADICIONADAS pelo próprio PR (arquivos novos em relação à
 * base de merge).
 *
 * Existe por causa de um deadlock estrutural: este gate valida
 * `REQUIRED_MIGRATIONS` contra o banco canônico AO VIVO, mas uma migration nova
 * só chega à produção DEPOIS do merge. Um PR que adicione a migration e a
 * inscreva na lista não conseguia passar no próprio gate — ficava bloqueado
 * para sempre (foi o que travou o PR #79).
 *
 * Migrations nessa condição são "pendentes esperadas", não "ausentes".
 * Fora de um PR (sem base de merge) o conjunto é vazio e nada muda.
 */
export function pendingPrMigrations(env = process.env, runGit = defaultRunGit) {
  const baseRef = env.GITHUB_BASE_REF;
  if (!baseRef) return new Set();

  try {
    const saida = runGit([
      "diff",
      "--name-only",
      "--diff-filter=A",
      `origin/${baseRef}...HEAD`,
      "--",
      "supabase/migrations/",
    ]);
    const versoes = saida
      .split("\n")
      .map((linha) => linha.trim())
      .filter(Boolean)
      .map((caminho) => caminho.split("/").pop() ?? "")
      .map((arquivo) => arquivo.match(/^(\d{14})_/)?.[1])
      .filter(Boolean);
    return new Set(versoes);
  } catch {
    // Sem git utilizável, preferimos o comportamento estrito (nada é perdoado)
    // a arriscar deixar passar uma migration realmente ausente.
    return new Set();
  }
}

function defaultRunGit(args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

export function evaluateRequiredMigrations(rows, required = REQUIRED_MIGRATIONS, pendentesDoPr = new Set()) {
  const present = new Set(rows.map((row) => String(row.version)));
  const missing = required.filter((version) => !present.has(version));

  const esperadas = missing.filter((version) => pendentesDoPr.has(version));
  const ausentes = missing.filter((version) => !pendentesDoPr.has(version));

  if (ausentes.length > 0) {
    throw new Error(`Migrations obrigatórias ausentes no canônico: ${ausentes.join(", ")}.`);
  }
  if (esperadas.length > 0) {
    console.warn(
      `[canonical-db-gates] Migrations introduzidas por este PR e ainda não aplicadas ao canônico (esperado): ${esperadas.join(", ")}.`,
    );
  }
  return { checked: required.length, pendingFromPr: esperadas };
}

export function evaluateFunctionPrivileges(functionRows, grantRows, expected = EXPECTED_FUNCTION_PRIVILEGES) {
  const existingFunctions = new Set(functionRows.map((row) => String(row.function_name)));
  const missingFunctions = expected
    .map((entry) => entry.functionName)
    .filter((functionName) => !existingFunctions.has(functionName));

  if (missingFunctions.length > 0) {
    throw new Error(`Funções sensíveis ausentes no canônico: ${missingFunctions.join(", ")}.`);
  }

  const actualByFunction = new Map();
  for (const entry of expected) {
    actualByFunction.set(entry.functionName, {
      anon: false,
      authenticated: false,
      service_role: false,
      PUBLIC: false,
    });
  }

  for (const row of grantRows) {
    const functionName = String(row.function_name);
    const grantee = String(row.grantee);
    if (!actualByFunction.has(functionName)) {
      continue;
    }
    if (grantee in actualByFunction.get(functionName)) {
      actualByFunction.get(functionName)[grantee] = true;
    }
  }

  const failures = [];
  for (const entry of expected) {
    const actual = actualByFunction.get(entry.functionName);
    for (const [role, expectedValue] of Object.entries(entry.expected)) {
      if (actual[role] !== expectedValue) {
        failures.push(`${entry.functionName} -> ${role}=${actual[role]} (esperado ${expectedValue})`);
      }
    }
  }

  if (failures.length > 0) {
    throw new Error(`ACL divergente em funções sensíveis: ${failures.join("; ")}.`);
  }

  return { checked: expected.length };
}

export function evaluateFixedPolicies(rows, expected = EXPECTED_FIXED_POLICIES) {
  const byKey = new Map(rows.map((row) => [fixedPolicyKey(row), row]));
  const failures = [];

  for (const entry of expected) {
    const key = fixedPolicyKey(entry);
    const actual = byKey.get(key);

    if (!actual) {
      failures.push(`${entry.tableName}.${entry.policyName} ausente`);
      continue;
    }

    const actualRoles = normalizeRolesCsv(actual.roles_csv);
    if (actualRoles !== normalizeRolesCsv(entry.rolesCsv)) {
      failures.push(`${entry.tableName}.${entry.policyName} roles=${actualRoles} (esperado ${entry.rolesCsv})`);
    }

    const actualQual = normalizeExpression(actual.qual);
    const actualWithCheck = normalizeExpression(actual.with_check);

    // Conter o fragmento esperado não basta: `(user_id = auth.uid()) OR true`
    // contém o predicado e libera todas as linhas.
    for (const [campo, expressao] of [["qual", actual.qual], ["with_check", actual.with_check]]) {
      if (hasTrueDisjunction(expressao)) {
        failures.push(`${entry.tableName}.${entry.policyName} ${campo} anulado por "OR true"`);
      }
    }

    for (const fragment of entry.qualMustInclude) {
      if (!actualQual.includes(normalizeExpression(fragment))) {
        failures.push(`${entry.tableName}.${entry.policyName} qual sem "${fragment}"`);
      }
    }

    for (const fragment of entry.withCheckMustInclude) {
      if (!actualWithCheck.includes(normalizeExpression(fragment))) {
        failures.push(`${entry.tableName}.${entry.policyName} with_check sem "${fragment}"`);
      }
    }
  }

  if (failures.length > 0) {
    throw new Error(`Policies corrigidas divergentes: ${failures.join("; ")}.`);
  }

  return { checked: expected.length };
}

export function hasTrueDisjunction(value) {
  const texto = String(value ?? "").toLowerCase();
  return /\bor\s*\(*\s*true\b/.test(texto) || /\btrue\s*\)*\s*or\b/.test(texto);
}

export function evaluateLiteralTruePolicies(rows, allowlist = ALLOWED_LITERAL_TRUE_POLICIES) {
  const expectedKeys = new Set(allowlist.map(policyKey));
  const actualKeys = new Set(rows.map(policyKey));
  const unexpected = rows.filter((row) => !expectedKeys.has(policyKey(row)));
  const missing = allowlist.filter((row) => !actualKeys.has(policyKey(row)));

  if (unexpected.length > 0 || missing.length > 0) {
    const parts = [];
    if (unexpected.length > 0) {
      parts.push(
        `extras: ${unexpected.map((row) => `${row.tableName ?? row.tablename}.${row.policyName ?? row.policyname}`).join(", ")}`,
      );
    }
    if (missing.length > 0) {
      parts.push(`ausentes: ${missing.map((row) => `${row.tableName}.${row.policyName}`).join(", ")}`);
    }
    throw new Error(`Policies literal-true fora do baseline: ${parts.join(" | ")}.`);
  }

  return { checked: allowlist.length };
}

export function evaluatePerformanceAlertConstraint(rows) {
  if (rows.length !== 1) {
    throw new Error(`Constraint performance_alerts_source_check esperada em 1 linha, recebidas ${rows.length}.`);
  }

  const normalized = normalizeExpression(rows[0].definition);
  for (const token of ["query_telemetry", "pg_stat_statements", "cron"]) {
    if (!normalized.includes(normalizeExpression(token))) {
      throw new Error(`Constraint performance_alerts_source_check sem o valor obrigatório "${token}".`);
    }
  }

  return { checked: 1 };
}

export function evaluateAnonWriteGrants(rows, allowlist = ALLOWED_ANON_WRITE_GRANTS) {
  const expectedKeys = new Set(allowlist.map(grantKey));
  const actualKeys = new Set(rows.map(grantKey));
  const unexpected = rows.filter((row) => !expectedKeys.has(grantKey(row)));
  const missing = allowlist.filter((row) => !actualKeys.has(grantKey(row)));

  if (unexpected.length > 0 || missing.length > 0) {
    const parts = [];
    if (unexpected.length > 0) {
      parts.push(
        `extras: ${unexpected.map((row) => `${row.tableName ?? row.tablename}:${row.privilegeType ?? row.privilege_type}:${row.grantee}`).join(", ")}`,
      );
    }
    if (missing.length > 0) {
      parts.push(`ausentes: ${missing.map((row) => `${row.tableName}:${row.privilegeType}:${row.grantee}`).join(", ")}`);
    }
    throw new Error(`Grants de escrita anônima fora do baseline: ${parts.join(" | ")}.`);
  }

  return { checked: allowlist.length };
}

export function evaluateWriteWithoutRolePolicies(rows, allowlist = ALLOWED_WRITE_WITHOUT_ROLE_POLICIES) {
  const allowedKeys = new Set(allowlist.map(policyKey));
  const byTable = new Map();
  for (const row of rows) {
    const tableName = String(row.tableName ?? row.tablename);
    if (!byTable.has(tableName)) {
      byTable.set(tableName, []);
    }
    byTable.get(tableName).push(row);
  }

  const violacoes = [];
  for (const [tableName, policies] of byTable) {
    const comPapel = policies.filter((row) => isTruthyFlag(row.temPapel ?? row.tem_papel));
    if (comPapel.length === 0) {
      continue;
    }
    for (const frouxa of policies) {
      if (isTruthyFlag(frouxa.temPapel ?? frouxa.tem_papel) || allowedKeys.has(policyKey(frouxa))) {
        continue;
      }
      violacoes.push(
        `${tableName}: ${policyName(frouxa)} (${frouxa.cmd}) não exige papel e anula ${policyName(comPapel[0])} (${comPapel[0].cmd})`,
      );
    }
  }

  if (violacoes.length > 0) {
    throw new Error(
      `Policy de escrita sem papel anulando policy com papel: ${violacoes.join("; ")}. ` +
        "Remova a policy frouxa ou passe a exigir has_role/has_any_role nela.",
    );
  }

  return { checked: rows.length };
}
export async function runCanonicalDbGates({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  if (typeof fetchImpl !== "function") {
    throw new Error("fetch indisponível para consultar a Management API do Supabase.");
  }

  const { accessToken, projectRef } = readEnv(env);

  const migrationRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: "migrations",
    sql: `
      SELECT version
      FROM supabase_migrations.schema_migrations
      WHERE version IN (${sqlStringList(REQUIRED_MIGRATIONS)})
      ORDER BY version;
    `,
  });

  const functionRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: "function-existence",
    sql: `
      SELECT pg_catalog.format('%I.%I(%s)', n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid)) AS function_name
      FROM pg_catalog.pg_proc AS p
      JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND pg_catalog.format('%I.%I(%s)', n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid))
            IN (${sqlStringList(EXPECTED_FUNCTION_PRIVILEGES.map((entry) => entry.functionName))})
      ORDER BY function_name;
    `,
  });

  const functionGrantRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: "function-grants",
    sql: `
      SELECT
        pg_catalog.format('%I.%I(%s)', n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid)) AS function_name,
        CASE
          WHEN acl.grantee = 0 THEN 'PUBLIC'
          ELSE pg_catalog.pg_get_userbyid(acl.grantee)
        END AS grantee
      FROM pg_catalog.pg_proc AS p
      JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
      CROSS JOIN LATERAL pg_catalog.aclexplode(COALESCE(p.proacl, pg_catalog.acldefault('f', p.proowner))) AS acl
      WHERE n.nspname = 'public'
        AND acl.privilege_type = 'EXECUTE'
        AND (
          acl.grantee = 0
          OR pg_catalog.pg_get_userbyid(acl.grantee) IN ('anon', 'authenticated', 'service_role')
        )
        AND pg_catalog.format('%I.%I(%s)', n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid))
            IN (${sqlStringList(EXPECTED_FUNCTION_PRIVILEGES.map((entry) => entry.functionName))})
      ORDER BY function_name, grantee;
    `,
  });

  const fixedPolicyRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: "fixed-policies",
    sql: `
      SELECT
        tablename,
        policyname,
        cmd,
        pg_catalog.array_to_string(roles, ',') AS roles_csv,
        qual,
        with_check
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND (${EXPECTED_FIXED_POLICIES.map(
          (entry) =>
            `(tablename = ${sqlString(entry.tableName)} AND policyname = ${sqlString(entry.policyName)} AND cmd = ${sqlString(entry.cmd)})`,
        ).join(" OR ")})
      ORDER BY tablename, policyname;
    `,
  });

  const literalTruePolicyRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: "literal-true-policies",
    sql: `
      SELECT
        tablename,
        policyname,
        cmd,
        pg_catalog.array_to_string(roles, ',') AS roles_csv
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND (
          pg_catalog.btrim(COALESCE(qual, '')) IN ('true', '(true)')
          OR pg_catalog.btrim(COALESCE(with_check, '')) IN ('true', '(true)')
        )
      ORDER BY tablename, policyname, cmd;
    `,
  });

  const writePolicyRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: "write-policies-sem-papel",
    sql: `
      SELECT
        tablename,
        policyname,
        cmd,
        pg_catalog.array_to_string(roles, ',') AS roles_csv,
        (
          COALESCE(qual, '') ILIKE '%has_role%'
          OR COALESCE(qual, '') ILIKE '%has_any_role%'
          OR COALESCE(with_check, '') ILIKE '%has_role%'
          OR COALESCE(with_check, '') ILIKE '%has_any_role%'
        ) AS tem_papel
      FROM pg_catalog.pg_policies
      WHERE schemaname = 'public'
        AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
        AND 'authenticated' = ANY(roles)
      ORDER BY tablename, policyname;
    `,
  });
    const constraintRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: "performance-alerts-constraint",
    sql: `
      SELECT
        c.conname AS constraint_name,
        pg_catalog.pg_get_constraintdef(c.oid, true) AS definition
      FROM pg_catalog.pg_constraint AS c
      JOIN pg_catalog.pg_class AS t ON t.oid = c.conrelid
      JOIN pg_catalog.pg_namespace AS n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public'
        AND t.relname = 'performance_alerts'
        AND c.conname = 'performance_alerts_source_check';
    `,
  });

  const anonWriteGrantRows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: "anon-write-grants",
    sql: `
      SELECT
        c.relname AS tablename,
        CASE
          WHEN acl.grantee = 0 THEN 'PUBLIC'
          ELSE pg_catalog.pg_get_userbyid(acl.grantee)
        END AS grantee,
        acl.privilege_type
      FROM pg_catalog.pg_class AS c
      JOIN pg_catalog.pg_namespace AS n ON n.oid = c.relnamespace
      CROSS JOIN LATERAL pg_catalog.aclexplode(COALESCE(c.relacl, pg_catalog.acldefault('r', c.relowner))) AS acl
      WHERE n.nspname = 'public'
        AND c.relkind IN ('r', 'p')
        AND acl.privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
        AND (
          acl.grantee = 0
          OR pg_catalog.pg_get_userbyid(acl.grantee) = 'anon'
        )
      ORDER BY tablename, grantee, privilege_type;
    `,
  });

  const summary = {
    projectRef,
    migrations: evaluateRequiredMigrations(migrationRows, REQUIRED_MIGRATIONS, pendingPrMigrations(env)),
    functions: evaluateFunctionPrivileges(functionRows, functionGrantRows),
    fixedPolicies: evaluateFixedPolicies(fixedPolicyRows),
    literalTruePolicies: evaluateLiteralTruePolicies(
      literalTruePolicyRows.map((row) => ({
        tableName: row.tablename,
        policyName: row.policyname,
        cmd: row.cmd,
        rolesCsv: row.roles_csv,
      })),
    ),
    writeWithoutRolePolicies: evaluateWriteWithoutRolePolicies(
      writePolicyRows.map((row) => ({
        tableName: row.tablename,
        policyName: row.policyname,
        cmd: row.cmd,
        rolesCsv: row.roles_csv,
        temPapel: row.tem_papel,
      })),
    ),
    performanceAlertsConstraint: evaluatePerformanceAlertConstraint(constraintRows),
    anonWriteGrants: evaluateAnonWriteGrants(
      anonWriteGrantRows.map((row) => ({
        tableName: row.tablename,
        grantee: row.grantee,
        privilegeType: row.privilege_type,
      })),
    ),
  };

  return summary;
}

export async function queryReadOnlyCatalog({ fetchImpl, accessToken, projectRef, queryName, sql }) {
  const response = await fetchImpl(`${READ_ONLY_ENDPOINT}/${projectRef}/database/query/read-only`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({ query: sql }),
    // Sem resposta em 30s a consulta aborta e o gate reprova, em vez de pendurar o job.
    signal: AbortSignal.timeout(30_000),
  });

  const rawBody = await response.text();
  let parsed;
  try {
    parsed = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    throw new Error(`Management API (${queryName}) respondeu JSON inválido com HTTP ${response.status}.`);
  }

  if (![200, 201].includes(response.status)) {
    const detail =
      parsed && typeof parsed === "object" && "message" in parsed && typeof parsed.message === "string"
        ? parsed.message
        : "sem detalhe";
    throw new Error(`Management API (${queryName}) falhou com HTTP ${response.status}: ${detail}.`);
  }

  if (!Array.isArray(parsed)) {
    throw new Error(`Management API (${queryName}) retornou formato inesperado; esperava array de linhas.`);
  }

  return parsed;
}

function policyKey(row) {
  const tableName = String(row.tableName ?? row.tablename);
  const policyName = String(row.policyName ?? row.policyname);
  const cmd = String(row.cmd);
  const rolesCsv = normalizeRolesCsv(row.rolesCsv ?? row.roles_csv);
  return `${tableName}|${policyName}|${cmd}|${rolesCsv}`;
}

function grantKey(row) {
  const tableName = String(row.tableName ?? row.tablename);
  const grantee = String(row.grantee);
  const privilegeType = String(row.privilegeType ?? row.privilege_type);
  return `${tableName}|${grantee}|${privilegeType}`;
}

function fixedPolicyKey(row) {
  const tableName = String(row.tableName ?? row.tablename);
  const policyName = String(row.policyName ?? row.policyname);
  return `${tableName}|${policyName}`;
}

function policyName(row) {
  return String(row.policyName ?? row.policyname);
}

function isTruthyFlag(value) {
  if (typeof value === "boolean") return value;
  const texto = String(value ?? "").trim().toLowerCase();
  return texto === "true" || texto === "t" || texto === "1";
}
function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function sqlStringList(values) {
  return values.map(sqlString).join(", ");
}

async function main() {
  const summary = await runCanonicalDbGates();
  console.log(
    [
      "✅ Gate canônico validado.",
      `Projeto: ${summary.projectRef}`,
      `Migrations: ${summary.migrations.checked}`,
      `Funções sensíveis: ${summary.functions.checked}`,
      `Policies corrigidas: ${summary.fixedPolicies.checked}`,
      `Policies literal-true allowlisted: ${summary.literalTruePolicies.checked}`,
      `Grants anon allowlisted: ${summary.anonWriteGrants.checked}`,
      `Policies de escrita sem papel allowlisted: ${summary.writeWithoutRolePolicies.checked}`,
    ].join(" "),
  );
}

// O Node resolve symlinks do módulo principal, mas não de `process.argv[1]`:
// invocado por um caminho com symlink a comparação crua falhava e o gate live
// saía 0 sem consultar o banco.
function isDirectExecution() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isDirectExecution()) {
  main().catch((error) => {
    console.error(`❌ ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
