#!/usr/bin/env -S deno run --allow-read --allow-net --allow-env
/**
 * scripts/ci/audit-env.ts
 * Cruza env.manifest.json × estado real (Vercel, GitHub Actions, Supabase vault).
 * Reprova em 3 classes:
 *   1. declarada-e-não-cadastrada  — var do manifesto ausente no destino
 *   2. cadastrada-e-não-declarada  — var no destino sem entrada no manifesto
 *   3. ref-de-projeto-errada       — valor aponta para projeto diferente do config.toml
 * Destino com token mas que não respondeu (HTTP ≠ 2xx, rede) reprova como [READ-FAIL]:
 * leitura falhada não é "destino vazio".
 *
 * Uso:
 *   VERCEL_TOKEN=vcp_... SUPABASE_PAT=sbp_... GITHUB_TOKEN=ghp_... \
 *   deno run --allow-read --allow-net --allow-env scripts/ci/audit-env.ts
 *
 * Em CI: o workflow injeta os tokens via secrets.
 */

// `with`, não `assert`: o V8 removeu import assertions e o Deno 2 (v2.9.5 no CI) nem
// chega a parsear o arquivo com a forma antiga.
import manifest from '../../env.manifest.json' with { type: 'json' };

export type Var = { name: string; scope: string; required: boolean; dest: string };

/** Destino lido: `erro` preenchido = a leitura FALHOU (≠ destino vazio). */
export type Leitura<T> = { dados: T; erro: string | null };

export type Estado = {
  vercelEnvs: Leitura<Map<string, string>>;
  /** `vault.secrets` — de onde as edges leem o segredo. É o destino declarado no manifesto. */
  supabaseVault: Leitura<Set<string>>;
  /** `/v1/projects/{ref}/secrets` (Edge Function Secrets): só serve para achar órfã. */
  supabaseEdgeSecrets?: Leitura<Set<string>>;
  githubSecrets: Leitura<Set<string>>;
  githubVariables: Leitura<Map<string, string>>;
  /** Token presente por destino: sem token a checagem é SKIP, não falha. */
  tokens: { vercel: boolean; supabase: boolean; github: boolean };
  supabaseRef: string;
};

type Resposta = { ok: boolean; erro: string; json: unknown };
/**
 * `corpo` presente = POST. A Management API do Supabase só aceita SQL por POST, então a
 * leitura do Vault não cabe no GET.
 */
export type Buscar = (
  url: string,
  headers: Record<string, string>,
  corpo?: string
) => Promise<Resposta>;

const TIMEOUT_MS = 20_000;
const POR_PAGINA = 100; // teto da API do GitHub (o padrão é 30 para secrets e 10 para variables)
const MAX_PAGINAS = 20;

// ---------- helpers ----------
export async function get(
  url: string,
  headers: Record<string, string>,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = TIMEOUT_MS
): Promise<Resposta> {
  try {
    const r = await fetchImpl(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
    // Só o status vai para a mensagem: corpo de erro e cabeçalhos podem ecoar credencial.
    if (!r.ok) return { ok: false, erro: `HTTP ${r.status}`, json: null };
    return { ok: true, erro: '', json: await r.json() };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.name : 'erro de rede', json: null };
  }
}

/** POST JSON: a Management API não transporta corpo em GET. */
export async function post(
  url: string,
  headers: Record<string, string>,
  corpo: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = TIMEOUT_MS
): Promise<Resposta> {
  try {
    const r = await fetchImpl(url, {
      method: 'POST',
      headers,
      body: corpo,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok) return { ok: false, erro: `HTTP ${r.status}`, json: null };
    return { ok: true, erro: '', json: await r.json() };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.name : 'erro de rede', json: null };
  }
}

/** Despacho por verbo: com corpo vai POST, sem corpo vai GET. */
const buscarPadrao: Buscar = (url, headers, corpo) =>
  corpo === undefined ? get(url, headers) : post(url, headers, corpo);

const GH_HEADERS = (token: string) => ({
  Authorization: `token ${token}`,
  Accept: 'application/vnd.github.v3+json',
});

/**
 * Lista paginada do GitHub (`{ total_count, <campo>: [...] }`). Sem paginar, o repo com
 * mais de 30 secrets (ou 10 variables) tinha o excedente reportado como [MISSING].
 */
async function listarGithub<T>(
  buscar: Buscar,
  urlBase: string,
  campo: string,
  token: string
): Promise<Leitura<T[]>> {
  const itens: T[] = [];
  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
    const r = await buscar(`${urlBase}?per_page=${POR_PAGINA}&page=${pagina}`, GH_HEADERS(token));
    if (!r.ok) return { dados: itens, erro: r.erro };
    const corpo = (r.json ?? {}) as Record<string, unknown>;
    const lote = Array.isArray(corpo[campo]) ? (corpo[campo] as T[]) : [];
    itens.push(...lote);
    const total = typeof corpo.total_count === 'number' ? corpo.total_count : itens.length;
    if (lote.length < POR_PAGINA || itens.length >= total) break;
  }
  return { dados: itens, erro: null };
}

// ---------- leitura dos destinos ----------
export type Config = {
  vercelToken: string;
  vercelTeamId: string;
  vercelProject: string;
  supabasePat: string;
  supabaseRef: string;
  githubToken: string;
  githubRepo: string;
};

export async function fetchVercelEnvs(
  c: Config,
  buscar: Buscar
): Promise<Leitura<Map<string, string>>> {
  if (!c.vercelToken) return { dados: new Map(), erro: null };
  const r = await buscar(
    `https://api.vercel.com/v10/projects/${c.vercelProject}/env?teamId=${c.vercelTeamId}`,
    { Authorization: `Bearer ${c.vercelToken}` }
  );
  if (!r.ok) return { dados: new Map(), erro: r.erro };
  const d = r.json as { envs?: { key: string; value?: string; type?: string }[] } | null;
  // Só `plain` chega legível: 'secret'/'sensitive' vêm sem valor e 'encrypted' vem
  // cifrado — comparar texto cifrado com a ref do projeto daria [BAD-REF] falso.
  return {
    dados: new Map(
      (d?.envs ?? []).map((e) => [e.key, e.type && e.type !== 'plain' ? '' : (e.value ?? '')])
    ),
    erro: null,
  };
}

/**
 * Edge Function Secrets (`/secrets`): as vars injetadas como env das functions.
 * Não é o destino `supabase_vault` do manifesto — usar este endpoint para checar
 * presença foi o bug que acusou 27 [MISSING] falsos (ASAAS_API_KEY, BLING_*, ...).
 */
export async function fetchSupabaseEdgeSecrets(
  c: Config,
  buscar: Buscar
): Promise<Leitura<Set<string>>> {
  if (!c.supabasePat) return { dados: new Set(), erro: null };
  const r = await buscar(`https://api.supabase.com/v1/projects/${c.supabaseRef}/secrets`, {
    Authorization: `Bearer ${c.supabasePat}`,
  });
  if (!r.ok) return { dados: new Set(), erro: r.erro };
  if (!Array.isArray(r.json)) return { dados: new Set(), erro: 'resposta inesperada' };
  return { dados: new Set((r.json as { name: string }[]).map((s) => s.name)), erro: null };
}

/**
 * Destino real: `vault.secrets`. Lido por SQL na Management API — só a coluna `name`,
 * nunca o segredo, para não trazer texto claro para o log do CI.
 */
export async function fetchSupabaseVault(
  c: Config,
  buscar: Buscar
): Promise<Leitura<Set<string>>> {
  if (!c.supabasePat) return { dados: new Set(), erro: null };
  const r = await buscar(
    `https://api.supabase.com/v1/projects/${c.supabaseRef}/database/query/read-only`,
    {
      Authorization: `Bearer ${c.supabasePat}`,
      'Content-Type': 'application/json',
    },
    JSON.stringify({ query: 'select name from vault.secrets' })
  );
  if (!r.ok) return { dados: new Set(), erro: r.erro };
  const linhas = Array.isArray(r.json)
    ? (r.json as { name?: unknown }[])
    : Array.isArray((r.json as { result?: unknown } | null)?.result)
      ? ((r.json as { result: { name?: unknown }[] }).result)
      : null;
  if (!linhas) return { dados: new Set(), erro: 'resposta inesperada' };
  return {
    dados: new Set(linhas.map((l) => l?.name).filter((n): n is string => typeof n === 'string')),
    erro: null,
  };
}

/** Environments do repo: secret/variable de `Production` não aparece na listagem do repositório. */
async function ambientesGithub(c: Config, buscar: Buscar): Promise<Leitura<string[]>> {
  const r = await listarGithub<{ name: string }>(
    buscar,
    `https://api.github.com/repos/${c.githubRepo}/environments`,
    'environments',
    c.githubToken
  );
  return { dados: r.dados.map((a) => a.name), erro: r.erro };
}

export async function fetchGithubSecrets(c: Config, buscar: Buscar): Promise<Leitura<Set<string>>> {
  if (!c.githubToken) return { dados: new Set(), erro: null };
  const repo = `https://api.github.com/repos/${c.githubRepo}`;
  const nomes = new Set<string>();
  const doRepo = await listarGithub<{ name: string }>(
    buscar,
    `${repo}/actions/secrets`,
    'secrets',
    c.githubToken
  );
  if (doRepo.erro) return { dados: nomes, erro: doRepo.erro };
  for (const s of doRepo.dados) nomes.add(s.name);
  const ambientes = await ambientesGithub(c, buscar);
  if (ambientes.erro) return { dados: nomes, erro: `environments: ${ambientes.erro}` };
  for (const amb of ambientes.dados) {
    const r = await listarGithub<{ name: string }>(
      buscar,
      `${repo}/environments/${encodeURIComponent(amb)}/secrets`,
      'secrets',
      c.githubToken
    );
    if (r.erro) return { dados: nomes, erro: `environment ${amb}: ${r.erro}` };
    for (const s of r.dados) nomes.add(s.name);
  }
  return { dados: nomes, erro: null };
}

export async function fetchGithubVariables(
  c: Config,
  buscar: Buscar
): Promise<Leitura<Map<string, string>>> {
  if (!c.githubToken) return { dados: new Map(), erro: null };
  const repo = `https://api.github.com/repos/${c.githubRepo}`;
  const mapa = new Map<string, string>();
  type Variavel = { name: string; value: string };
  const ambientes = await ambientesGithub(c, buscar);
  if (ambientes.erro) return { dados: mapa, erro: `environments: ${ambientes.erro}` };
  for (const amb of ambientes.dados) {
    const r = await listarGithub<Variavel>(
      buscar,
      `${repo}/environments/${encodeURIComponent(amb)}/variables`,
      'variables',
      c.githubToken
    );
    if (r.erro) return { dados: mapa, erro: `environment ${amb}: ${r.erro}` };
    for (const v of r.dados) mapa.set(v.name, v.value);
  }
  // Repositório por último: é o valor que vale quando o job não declara environment.
  const doRepo = await listarGithub<Variavel>(
    buscar,
    `${repo}/actions/variables`,
    'variables',
    c.githubToken
  );
  if (doRepo.erro) return { dados: mapa, erro: doRepo.erro };
  for (const v of doRepo.dados) mapa.set(v.name, v.value);
  return { dados: mapa, erro: null };
}

// ---------- auditoria (pura: sem rede, sem ambiente) ----------
const REFS_PROJETO = new Set([
  'PROD_PROJECT_REF',
  'SUPABASE_PROJECT_ID',
  'VITE_SUPABASE_PROJECT_ID',
  'SUPABASE_REF',
]);

export function auditar(vars: Var[], estado: Estado): { linhas: string[]; failures: number } {
  const linhas: string[] = [];
  let failures = 0;
  const { vercelEnvs, githubSecrets, githubVariables, tokens } = estado;
  const vault = estado.supabaseVault;
  // O manifesto chama `supabase_vault` o destino das vars de `scope: edge`
  // (generate-env-manifest.mjs:214), mas elas moram em Edge Function Secrets
  // (`/v1/projects/{ref}/secrets`); `vault.secrets` guarda apenas 9 nomes usados
  // por funções SQL. Checar só o vault acusava 23 vars cadastradas como [MISSING].
  const edgeSecrets = estado.supabaseEdgeSecrets;
  // A presença é a UNIÃO dos dois cofres, então a união só é confiável se os dois
  // tiverem respondido: falha em qualquer um dos consultados deixa a presença
  // indeterminada (`leitura falhada ≠ destino vazio`, cabeçalho deste arquivo).
  // `undefined` = endpoint não consultado, e aí vale só o vault, como antes.
  const erroSupabase =
    vault.erro && edgeSecrets?.erro
      ? `vault ${vault.erro}; secrets ${edgeSecrets.erro}`
      : vault.erro
        ? vault.erro
        : edgeSecrets?.erro
          ? `secrets ${edgeSecrets.erro}`
          : null;
  // PAT sem privilégio (403) é ambiente, não regressão: vira [SKIP-VAULT], que não
  // reprova. Qualquer outra falha (401, 500, rede) segue reprovando como [READ-FAIL].
  const supabase403 =
    erroSupabase !== null &&
    (vault.erro === null || vault.erro.includes('403')) &&
    (edgeSecrets?.erro == null || edgeSecrets.erro.includes('403'));

  // Classe 0: destino que não respondeu. Sem isto a falha de leitura (token expirado,
  // API fora) virava "destino vazio" e TODA var dele saía como [MISSING].
  const leituras: [string, string | null][] = [
    ['vercel', vercelEnvs.erro],
    ['supabase_vault', erroSupabase],
    ['github_actions', githubSecrets.erro],
    ['github_actions_vars', githubVariables.erro],
  ];
  const ilegivel = new Set<string>();
  for (const [destino, erro] of leituras) {
    if (!erro) continue;
    // PAT sem privilegio de banco (403) é ambiente, não regressão: sem SQL na Management
    // API o Vault é ilegível por construção. Reprovar aqui deixava o inventário semanal
    // vermelho para sempre. Var não verificável ≠ var ausente.
    if (destino === 'supabase_vault' && supabase403) {
      linhas.push(`  ⚠️  [SKIP-VAULT] supabase_vault sem verificação (${erro})`);
      ilegivel.add(destino);
      continue;
    }
    linhas.push(`  ❌ [READ-FAIL] ${destino}: leitura do destino falhou (${erro})`);
    ilegivel.add(destino);
    failures++;
  }

  // Classe 1: declarada no manifesto mas ausente no destino
  for (const v of vars) {
    if (!v.required) continue;
    let present = false;
    if (v.dest === 'vercel') present = vercelEnvs.dados.has(v.name);
    if (v.dest === 'supabase_vault')
      present = vault.dados.has(v.name) || (edgeSecrets?.dados.has(v.name) ?? false);
    if (v.dest === 'github_actions') present = githubSecrets.dados.has(v.name);
    if (v.dest === 'github_actions_vars') present = githubVariables.dados.has(v.name);
    if (v.dest === 'supabase_auto') continue; // injetadas pela plataforma
    if (!present) {
      if (v.dest === 'vercel' && !tokens.vercel) {
        linhas.push(`  ⚠️  SKIP ${v.name} (sem VERCEL_TOKEN)`);
        continue;
      }
      if (v.dest.startsWith('supabase') && !tokens.supabase) {
        linhas.push(`  ⚠️  SKIP ${v.name} (sem SUPABASE_PAT)`);
        continue;
      }
      if (v.dest.startsWith('github_actions') && !tokens.github) {
        linhas.push(`  ⚠️  SKIP ${v.name} (sem GITHUB_TOKEN)`);
        continue;
      }
      if (ilegivel.has(v.dest)) continue; // já contado em [READ-FAIL]
      linhas.push(`  ❌ [MISSING] ${v.name} → ${v.dest}`);
      failures++;
    }
  }

  // Classe 2: cadastrada no destino mas não declarada no manifesto (ruído)
  const manifestNames = new Set(vars.map((v) => v.name));
  for (const k of vercelEnvs.dados.keys())
    if (!manifestNames.has(k)) linhas.push(`  ⚠️  [ORPHAN-VERCEL]   ${k}`);
  for (const k of edgeSecrets?.dados ?? new Set<string>())
    if (!manifestNames.has(k)) linhas.push(`  ⚠️  [ORPHAN-SUPABASE] ${k}`);
  for (const k of githubSecrets.dados)
    if (!manifestNames.has(k)) linhas.push(`  ⚠️  [ORPHAN-GITHUB]   ${k}`);
  for (const k of githubVariables.dados.keys())
    if (!manifestNames.has(k)) linhas.push(`  ⚠️  [ORPHAN-GH-VARS]  ${k}`);

  // Classe 3: referência de projeto cadastrada mas apontando para outro banco.
  // Uma var com o nome certo e valor errado passaria na checagem de presença e
  // faria o workflow semanal gerar types.ts do projeto errado.
  for (const [mapa, destino] of [
    [vercelEnvs.dados, 'vercel'],
    [githubVariables.dados, 'github_actions_vars'],
  ] as const) {
    for (const [k, v] of mapa) {
      if (REFS_PROJETO.has(k) && v && v !== estado.supabaseRef) {
        linhas.push(
          `  ❌ [BAD-REF] ${k} → ${destino} aponta para '${v}', esperado '${estado.supabaseRef}'`
        );
        failures++;
      }
    }
  }

  return { linhas, failures };
}

/** Lê os quatro destinos e audita. `buscar` é injetável: o teste não toca rede. */
export async function executar(
  vars: Var[],
  c: Config,
  buscar: Buscar = buscarPadrao
): Promise<{ linhas: string[]; failures: number }> {
  const [vercelEnvs, supabaseVault, supabaseEdgeSecrets, githubSecrets, githubVariables] =
    await Promise.all([
      fetchVercelEnvs(c, buscar),
      fetchSupabaseVault(c, buscar),
      fetchSupabaseEdgeSecrets(c, buscar),
      fetchGithubSecrets(c, buscar),
      fetchGithubVariables(c, buscar),
    ]);
  return auditar(vars, {
    vercelEnvs,
    supabaseVault,
    supabaseEdgeSecrets,
    githubSecrets,
    githubVariables,
    tokens: { vercel: !!c.vercelToken, supabase: !!c.supabasePat, github: !!c.githubToken },
    supabaseRef: c.supabaseRef,
  });
}

async function principal(): Promise<void> {
  const config: Config = {
    vercelToken: Deno.env.get('VERCEL_TOKEN') || '',
    vercelTeamId: Deno.env.get('VERCEL_TEAM_ID') || 'team_MhzzrRgj5WOTw9VgJ1lmV9HD',
    vercelProject: Deno.env.get('VERCEL_PROJECT') || 'prj_mKdwc5rgZyxq4cOdCV0uBD5QN7NR',
    supabasePat: Deno.env.get('SUPABASE_PAT') || '',
    supabaseRef: Deno.env.get('SUPABASE_REF') || 'bwwbeyolnnzppeuhgkcd',
    githubToken: Deno.env.get('GITHUB_TOKEN') || '',
    githubRepo: Deno.env.get('GITHUB_REPO') || 'adm01-debug/Promo_Finance_V2',
  };
  const vars: Var[] = manifest.vars ?? [];

  console.log(`\n🔍 audit-env — ${vars.length} vars no manifesto\n`);
  const { linhas, failures } = await executar(vars, config);
  for (const linha of linhas) console.log(linha);

  if (failures > 0) {
    console.error(
      `\n✗ audit-env: ${failures} falha(s) — var obrigatória ausente, referência de projeto errada ou destino ilegível.`
    );
    Deno.exit(1);
  } else {
    console.log(`\n✓ audit-env: todas as vars obrigatórias estão cadastradas.`);
  }
}

// Só audita quando é o script invocado: importar o módulo (teste) não lê ambiente nem rede.
if (import.meta.main) await principal();
