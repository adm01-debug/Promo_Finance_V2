import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger, redigirTexto } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
const log = createLogger('external-data');

/** E-160: dependências injetáveis (env, client do usuário e client externo). */
export interface DepsExternalData {
  env: (nome: string) => string | undefined;
  clientDoUsuario: (authHeader: string) => SupabaseClient;
  clientExterno: (url: string, chave: string) => SupabaseClient;
}

const depsPadrao: DepsExternalData = {
  env: (nome) => Deno.env.get(nome),
  clientDoUsuario: (authHeader) =>
    createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    }),
  clientExterno: (url, chave) => createClient(url, chave),
};

// ── Telemetry constants ─────────────────────────────────────────────────
const SLOW_QUERY_THRESHOLD_MS = 3000;
const VERY_SLOW_QUERY_THRESHOLD_MS = 8000;

// ── Telemetry helper ────────────────────────────────────────────────────
async function emitTelemetry(opts: {
  operation: string;
  table_name?: string;
  rpc_name?: string;
  duration_ms: number;
  record_count?: number;
  query_limit?: number;
  query_offset?: number;
  count_mode?: string;
  error_message?: string;
  user_id?: string;
  empresa_id?: string;
}) {
  let severity = 'normal';
  // error_message pode vir do client e carregar texto livre (PII/segredo
  // interpolado) — redige uma vez e usa a versão segura no log e no insert.
  const errorMessage = opts.error_message ? redigirTexto(opts.error_message) : undefined;
  if (opts.error_message) {
    severity = 'error';
  } else if (opts.duration_ms >= VERY_SLOW_QUERY_THRESHOLD_MS) {
    severity = 'very_slow';
  } else if (opts.duration_ms >= SLOW_QUERY_THRESHOLD_MS) {
    severity = 'slow';
  }

  // Structured console logging
  const icon =
    severity === 'very_slow'
      ? '🔴'
      : severity === 'slow'
        ? '🟡'
        : severity === 'error'
          ? '❌'
          : '✅';
  const target = opts.rpc_name || opts.table_name || 'unknown';
  const line =
    `${icon} [telemetry] ${opts.operation}:${target} ${opts.duration_ms}ms` +
    ` | records=${opts.record_count ?? '-'}` +
    ` limit=${opts.query_limit ?? '-'}` +
    ` offset=${opts.query_offset ?? '-'}` +
    ` count=${opts.count_mode ?? '-'}`;

  if (severity === 'very_slow') {
    log.warn(`⚠️ VERY SLOW QUERY: ${line}`);
  } else if (severity === 'slow') {
    log.warn(`⚠️ SLOW QUERY: ${line}`);
  } else if (severity === 'error') {
    log.error(`${line} error=${errorMessage}`);
  } else {
    log.info('log_console', { context: { args: [line] } });
  }

  // Only persist slow/error queries to avoid flooding
  if (severity === 'normal') return;

  try {
    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Fire-and-forget: persist but don't block the response
    serviceClient
      .from('query_telemetry')
      .insert({
        operation: opts.operation,
        table_name: opts.table_name || null,
        rpc_name: opts.rpc_name || null,
        duration_ms: opts.duration_ms,
        record_count: opts.record_count ?? null,
        query_limit: opts.query_limit ?? null,
        query_offset: opts.query_offset ?? null,
        count_mode: opts.count_mode ?? null,
        severity,
        error_message: errorMessage || null,
        user_id: opts.user_id || null,
        empresa_id: opts.empresa_id || null,
      })
      .then(({ error: insertErr }) => {
        if (insertErr)
          log.warn('[telemetry-persist] Insert failed:', {
            context: { args: [insertErr.message] },
          });
      });
  } catch (e) {
    // Fire-and-forget: NEVER block the main response
    log.error('[telemetry] Failed to persist telemetry:', {
      error_message: mensagemErro(e),
      context: contextoErro(e),
    });
  }
}

// ── Main handler (v2: graceful fallback when EXTERNAL_* secrets missing) ──

/** FIN-01: papéis com acesso legítimo ao cadastro externo de clientes/fornecedores. */
const PAPEIS_CADASTRO_EXTERNO = new Set([
  'admin',
  'financeiro',
  'operacional',
  'comercial',
  'vendedor',
  'vendas',
  'gestor',
  'gerente',
]);

/** FIN-01: a chave de serviço do cadastro externo ignora RLS, e antes qualquer
 * membro ativo podia paginar a base inteira de clientes/fornecedores. Agora a
<<<<<<< HEAD
 * listagem exige papel com acesso comercial/operacional no vínculo ativo. */
async function temPapelDeCadastro(
  client: SupabaseClient,
  papeisDosVinculos: ReadonlyArray<{ empresa_id: string; ativo: boolean }>
): Promise<boolean> {
  const vinculosAtivos = papeisDosVinculos.filter((v) => v.ativo);
  if (vinculosAtivos.length === 0) return false;

  // Papel por empresa (coluna real da tabela: `user_empresas.role`).
  const { data: empresas, error: erroEmpresas } = await client
    .from('user_empresas')
    .select('role')
    .eq('ativo', true);
  const papeis = new Set<string>();
  if (!erroEmpresas) {
    for (const linha of (empresas ?? []) as Array<{ role: string | null }>) {
      if (linha.role) papeis.add(linha.role);
    }
=======
 * listagem exige papel com acesso comercial/operacional no vínculo ativo.
 * A coluna é `user_empresas.role` (a `papel` foi aposentada em
 * 20261214001000_aposenta_rotulos_app_role.sql). As leituras abaixo saem com a
 * sessão do usuário, então o RLS já devolve só os vínculos dele. */
async function temPapelDeCadastro(client: SupabaseClient): Promise<boolean> {
  const papeis = new Set<string>();

  const { data: vinculos, error: erroVinculos } = await client
    .from('user_empresas')
    .select('role')
    .eq('ativo', true);
  if (erroVinculos) return false;
  for (const linha of (vinculos ?? []) as Array<{ role: string | null }>) {
    if (linha.role) papeis.add(linha.role);
>>>>>>> b5c0dd830 (fix(seg): absorve as PRs #1209 e #1198 (FIN-01 e FIN-02, somente leitura))
  }

  // Papel global (`user_roles`), usado por admin/master.
  const { data: roles, error: erroRoles } = await client.from('user_roles').select('role');
  if (!erroRoles) {
    for (const linha of (roles ?? []) as Array<{ role: string | null }>) {
      if (linha.role) papeis.add(linha.role);
    }
  }

  return [...papeis].some((papel) => PAPEIS_CADASTRO_EXTERNO.has(papel.trim().toLowerCase()));
}

async function processar(req: Request, deps: DepsExternalData): Promise<Response> {
  const _t0 = Date.now();
  try {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    const startTime = performance.now();
    let userId: string | undefined;

    try {
      // Verify caller is authenticated
      const authHeader = req.headers.get('Authorization');
      if (!authHeader?.startsWith('Bearer ')) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }

      const localSupabase = deps.clientDoUsuario(authHeader);

      const {
        data: { user },
        error: userError,
      } = await localSupabase.auth.getUser();
      if (userError || !user) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }
      userId = user.id;

      // Compensating control: user must be an active member of at least one empresa.
      // Prevents deactivated users and service tokens with no empresa binding from
      // accessing the external CRM (which is queried with service_role, bypassing RLS).
      // Scope note: the external CRM is a single shared Gestao de Clientes project
      // (read-only). All empresas in Promo Finance share the same external client/supplier
      // dataset. empresa_id is captured for audit trails and telemetry, not for row-level
      // filtering in the external DB (which has no per-empresa partition).
      const { data: vinculos } = await localSupabase
        .from('user_empresas')
        .select('empresa_id, ativo')
        .eq('ativo', true);
      const vinculosAtivos = (vinculos ?? []) as Array<{ empresa_id: string; ativo: boolean }>;
      if (vinculosAtivos.length === 0) {
        return problem(req, 'FORBIDDEN', 'Sem empresa ativa associada ao usuário.');
      }
      const empresaId = vinculosAtivos[0].empresa_id;

      // FIN-01: a chave de serviço do cadastro externo ignora RLS, e antes qualquer
      // membro ativo podia paginar a base inteira de clientes/fornecedores. Agora a
      // listagem exige papel com acesso comercial/operacional.
<<<<<<< HEAD
      if (!(await temPapelDeCadastro(localSupabase, vinculosAtivos))) {
=======
      if (!(await temPapelDeCadastro(localSupabase))) {
>>>>>>> b5c0dd830 (fix(seg): absorve as PRs #1209 e #1198 (FIN-01 e FIN-02, somente leitura))
        return problem(
          req,
          'FORBIDDEN',
          'Papel sem permissão para consultar o cadastro externo de clientes e fornecedores.'
        );
      }

      // Parse request
      const url = new URL(req.url);
      const tabela = url.searchParams.get('tabela');
      // Remove caracteres reservados da sintaxe de filtro do PostgREST (`,` `(` `)` `"` `\`)
      // para que o termo não altere a cláusula `.or()` montada abaixo.
      const search = (url.searchParams.get('search') || '')
        .replace(/[,()"\\]/g, ' ')
        .trim()
        .slice(0, 100);
      const page = parseInt(url.searchParams.get('page') || '1');
<<<<<<< HEAD
      const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 50);
=======
      // Teto 200 acompanha a UI (`limit: 200` em useClientesFornecedores); cortar em 50
      // truncava a lista de clientes/fornecedores sem avisar.
      const limit = Math.min(
        Math.max(parseInt(url.searchParams.get('limit') || '50', 10) || 50, 1),
        200
      );
>>>>>>> b5c0dd830 (fix(seg): absorve as PRs #1209 e #1198 (FIN-01 e FIN-02, somente leitura))
      const offset = (page - 1) * limit;

      if (!tabela || !['clientes', 'fornecedores'].includes(tabela)) {
        return problem(
          req,
          'VALIDATION_ERROR',
          'Parâmetro "tabela" inválido. Use: clientes ou fornecedores'
        );
      }

      // Connect to external DB
      const extUrl = deps.env('EXTERNAL_SUPABASE_URL')?.trim();
      const extKeyRaw = deps.env('EXTERNAL_SUPABASE_SERVICE_KEY')?.trim();
      if (!extUrl || !extKeyRaw) {
        const missing: string[] = [];
        if (!extUrl) missing.push('EXTERNAL_SUPABASE_URL');
        if (!extKeyRaw) missing.push('EXTERNAL_SUPABASE_SERVICE_KEY');

        const message =
          `Integração de dados externos (clientes/fornecedores) não configurada. ` +
          `Secret(s) ausente(s): ${missing.join(', ')}. ` +
          `Configure em Lovable Cloud → Edge Functions → Secrets para habilitar a sincronização. ` +
          `Enquanto isso, a listagem retorna vazia (fallback) sem interromper o app.`;

        log.warn(
          `[external-data] EXTERNAL_DB_NOT_CONFIGURED — missing=[${missing.join(', ')}] tabela=${tabela}`
        );

        return new Response(
          JSON.stringify({
            data: [],
            total: 0,
            page: 1,
            limit: 0,
            total_pages: 0,
            fallback: true,
            error: 'EXTERNAL_DB_NOT_CONFIGURED',
            message,
            missing_secrets: missing,
            hint: 'Adicione os secrets EXTERNAL_SUPABASE_URL e EXTERNAL_SUPABASE_SERVICE_KEY nas Edge Functions Secrets do projeto.',
            docs_url: 'https://docs.lovable.dev/features/cloud#secrets',
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      let extKey = extKeyRaw.replace(/[^\x20-\x7E]/g, '').trim();
      const jwtMatch = extKey.match(/eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
      if (jwtMatch) {
        extKey = jwtMatch[0];
      }

      const extSupabase = deps.clientExterno(extUrl, extKey);

      const isCliente = tabela === 'clientes';
      const filterField = isCliente ? 'is_customer' : 'is_supplier';
      const joinTable = isCliente ? 'customers' : 'suppliers';

      // FIN-01: `*` trazia a linha inteira da empresa externa (e-mails, telefones,
      // campos internos). Só vai para o navegador a lista mínima usada pela UI.
<<<<<<< HEAD
      const selectFields = `id,razao_social,nome_fantasia,cnpj,nome_crm,status,ramo_atividade,website,logo_url,grupo_economico,inscricao_estadual,is_customer,is_supplier,created_at,updated_at,${joinTable}(ramo_atividade,observacoes${isCliente ? ',vendedor_nome,cliente_ativado,ja_comprou,total_pedidos,valor_total_compras,ticket_medio,grupo_clientes' : ',categoria,tipo_fornecedor,prazo_entrega_medio,pedido_minimo,forma_pagamento,prazo_pagamento'}),contacts(full_name)`;
=======
      const selectFields = `id,razao_social,nome_fantasia,cnpj,nome_crm,status,ramo_atividade,website,logo_url,grupo_economico,inscricao_estadual,is_customer,is_supplier,created_at,updated_at,${joinTable}(ramo_atividade${isCliente ? ',observacoes,vendedor_nome,cliente_ativado,ja_comprou,total_pedidos,valor_total_compras,ticket_medio,grupo_clientes' : ',categoria,tipo_fornecedor,prazo_entrega_medio,pedido_minimo,forma_pagamento,prazo_pagamento'}),contacts(full_name)`;
>>>>>>> b5c0dd830 (fix(seg): absorve as PRs #1209 e #1198 (FIN-01 e FIN-02, somente leitura))

      // Measure external query time
      const queryStart = performance.now();

      // `exact` força um COUNT(*) completo sobre o join a cada página. Com 1200+
      // empresas o statement estourava o timeout do gateway (713 ocorrências em
      // 7 dias) e a listagem voltava vazia. `planned` usa a estimativa do
      // planner do Postgres para o total, sem varrer a tabela.
      let query = extSupabase
        .from('companies')
        .select(selectFields, { count: 'planned' })
        .eq(filterField, true)
        .is('deleted_at', null);

      if (search) {
        query = query.or(
          `razao_social.ilike.%${search}%,nome_fantasia.ilike.%${search}%,cnpj.ilike.%${search}%,nome_crm.ilike.%${search}%`
        );
      }

      query = query.order('razao_social', { ascending: true }).range(offset, offset + limit - 1);

      const { data, error, count } = await query;
      const queryDurationMs = Math.round(performance.now() - queryStart);

      if (error) {
        log.error(`[external-data] Error querying companies (${tabela}):`, {
          error_message: mensagemErro(error),
          context: contextoErro(error),
        });

        // Emit error telemetry
        void emitTelemetry({
          operation: 'SELECT',
          table_name: `companies (${tabela})`,
          duration_ms: queryDurationMs,
          query_limit: limit,
          query_offset: offset,
          count_mode: 'planned',
          error_message: error.message,
          user_id: userId,
          empresa_id: empresaId,
        });

        // etapa 200: a telemetria acima já guarda o error_message; a resposta
        // não devolve detalhe de Postgres (o `details: error` serializava a mensagem).
        return problem(req, 'INTERNAL', 'Erro interno ao consultar os dados externos.');
      }

      // Emit telemetry for successful queries
      void emitTelemetry({
        operation: 'SELECT',
        table_name: `companies (${tabela})`,
        duration_ms: queryDurationMs,
        record_count: data?.length ?? 0,
        query_limit: limit,
        query_offset: offset,
        count_mode: 'planned',
        user_id: userId,
        empresa_id: empresaId,
      });

      // Map external "companies" format to the local format expected by the frontend
      // O select montado por template literal tipa `data` como erro de parser do
      // PostgREST; o formato real é a linha de `companies`.
      const linhas = (data ?? []) as unknown as Array<Record<string, unknown>>;
      const mappedData = linhas.map((company) => {
        const subData = company[joinTable] as Record<string, unknown> | null;

        return {
          id: company.id,
          razao_social: company.razao_social || '',
          nome_fantasia: company.nome_fantasia || '',
          cnpj_cpf: company.cnpj || '',
          nome: company.nome_crm || company.nome_fantasia || company.razao_social || '',
          email: null,
          telefone: null,
          // FIN-01: o nome do contato é dado pessoal e não é usado pela listagem.
          contato: null,
          ativo: company.status === 'ativo',
          ramo_atividade: company.ramo_atividade || (subData ? subData.ramo_atividade : null),
          observacoes: subData && 'observacoes' in subData ? (subData.observacoes ?? null) : null,
          created_at: company.created_at,
          updated_at: company.updated_at,
          website: company.website,
          logo_url: company.logo_url,
          grupo_economico: company.grupo_economico,
          inscricao_estadual: company.inscricao_estadual,
          status_externo: company.status,
          is_customer: company.is_customer,
          is_supplier: company.is_supplier,
          ...(isCliente && subData
            ? {
                vendedor_nome: subData.vendedor_nome,
                cliente_ativado: subData.cliente_ativado,
                ja_comprou: subData.ja_comprou,
                total_pedidos: subData.total_pedidos,
                valor_total_compras: subData.valor_total_compras,
                ticket_medio: subData.ticket_medio,
                grupo_clientes: subData.grupo_clientes,
              }
            : {}),
          ...(!isCliente && subData
            ? {
                categoria: subData.categoria,
                tipo_fornecedor: subData.tipo_fornecedor,
                prazo_entrega_medio: subData.prazo_entrega_medio,
                pedido_minimo: subData.pedido_minimo,
                forma_pagamento: subData.forma_pagamento,
                prazo_pagamento: subData.prazo_pagamento,
              }
            : {}),
        };
      });

      return new Response(
        JSON.stringify({
          data: mappedData,
          total: count,
          page,
          limit,
          total_pages: Math.ceil((count || 0) / limit),
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    } catch (error) {
      const durationMs = Math.round(performance.now() - startTime);
      log.error('[external-data] Unexpected error:', {
        error_message: mensagemErro(error),
        context: contextoErro(error),
      });

      // Emit telemetry for unexpected errors
      void emitTelemetry({
        operation: 'SELECT',
        table_name: 'companies',
        duration_ms: durationMs,
        error_message: (error as Error).message,
        user_id: userId,
      });

      // etapa 200: mensagem interna só no log/telemetria; a resposta é pública.
      return problem(req, 'INTERNAL', 'Erro interno ao consultar os dados externos.');
    }
  } finally {
    log.info('request', { duration_ms: Date.now() - _t0 });
    await log.flush();
  }
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsExternalData = depsPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability('external-data', handler));
}

// Export for testing
export { emitTelemetry };
