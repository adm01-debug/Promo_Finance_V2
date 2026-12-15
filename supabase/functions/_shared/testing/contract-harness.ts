/**
 * E-161: harness de teste de contrato das Edge Functions.
 *
 * Os testes reimplementavam mocks de `Deno.env`/`fetch` em cada arquivo. Aqui
 * fica o kit único para exercitar o handler real (`createHandler(deps)`, E-160)
 * em memória:
 *
 *  - `invoke(handler, opts)`: monta a `Request` (JSON, corpo bruto ou form),
 *    chama o handler e devolve status, headers e corpo já lido;
 *  - `fakeSupabase(opts)`: client em memória (tabelas, RPCs, storage, auth)
 *    que registra toda chamada em `chamadas`;
 *  - `fakeEnv(valores)`: leitor de env para `deps.env` e, quando o código lê
 *    `Deno.env` direto, `instalar()` com restauração;
 *  - `signHmac(segredo, corpo, provedor)`: headers de assinatura + timestamp +
 *    nonce no formato que `_shared/webhook-auth.ts` aceita;
 *  - `expectProblem(res, esperado)`: afirma status, CORS, `code` e
 *    `fields[].path` do envelope de erro.
 *
 * Nada aqui fala com a rede: o CI roda com `--allow-net` só no loopback.
 */
import { assert, assertEquals, assertExists } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

export type Handler = (req: Request) => Promise<Response> | Response;

/** Origem padrão das requisições de teste — está na allowlist de `_shared/cors.ts`. */
export const ORIGEM_TESTE = 'http://localhost:5173';

// ───────────────────────────── invoke ─────────────────────────────

export interface OpcoesInvoke {
  method?: string;
  /** Caminho após o host (ex.: `/scim-server/scim/v2/Users`). */
  path?: string;
  headers?: Record<string, string>;
  /** Serializado como JSON (com `Content-Type: application/json`). */
  body?: unknown;
  /** Corpo exatamente como enviado — para JSON truncado, form-encoded, HMAC. */
  rawBody?: string | Uint8Array | FormData;
  /** `null` não envia `Origin` (chamada servidor-a-servidor). */
  origin?: string | null;
}

export interface ResultadoInvoke {
  res: Response;
  status: number;
  headers: Headers;
  /** JSON quando o corpo é JSON; texto cru caso contrário; `null` se vazio. */
  // deno-lint-ignore no-explicit-any
  corpo: any;
  texto: string;
}

export function montarRequest(opts: OpcoesInvoke = {}): Request {
  const method = opts.method ?? 'POST';
  const headers = new Headers(opts.headers ?? {});
  const origem = opts.origin === undefined ? ORIGEM_TESTE : opts.origin;
  if (origem) headers.set('origin', origem);

  let body: BodyInit | undefined;
  if (opts.rawBody !== undefined) {
    body = opts.rawBody as BodyInit;
  } else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body);
    if (!headers.has('content-type')) headers.set('content-type', 'application/json');
  }
  const semCorpo = method === 'GET' || method === 'HEAD';
  return new Request(`http://localhost${opts.path ?? '/fn'}`, {
    method,
    headers,
    body: semCorpo ? undefined : body,
  });
}

export async function invoke(handler: Handler, opts: OpcoesInvoke = {}): Promise<ResultadoInvoke> {
  const res = await handler(montarRequest(opts));
  const texto = await res.text();
  let corpo: unknown = null;
  if (texto.length > 0) {
    try {
      corpo = JSON.parse(texto);
    } catch {
      corpo = texto;
    }
  }
  return { res, status: res.status, headers: res.headers, corpo, texto };
}

// ─────────────────────────── expectProblem ───────────────────────────

export interface ProblemaEsperado {
  status: number;
  /** `code` do envelope (`VALIDATION_ERROR`, `UNAUTHORIZED`...). */
  code?: string;
  /** Cada caminho precisa aparecer (igual ou prefixo) em `fields[].path`. */
  fieldPaths?: string[];
  /** `true` exige o header; string exige o valor exato. Padrão: `true`. */
  cors?: boolean | string;
}

export function expectProblem(
  resultado: ResultadoInvoke,
  esperado: ProblemaEsperado
): Record<string, unknown> {
  const rotulo = `resposta ${resultado.status} ${resultado.texto.slice(0, 300)}`;
  assertEquals(resultado.status, esperado.status, rotulo);

  const cors = esperado.cors ?? true;
  if (cors !== false) {
    const origem = resultado.headers.get('access-control-allow-origin');
    assertExists(origem, `sem Access-Control-Allow-Origin — ${rotulo}`);
    if (typeof cors === 'string') assertEquals(origem, cors, rotulo);
  }

  const corpo = resultado.corpo as Record<string, unknown> | null;
  assert(corpo && typeof corpo === 'object', `corpo não é JSON — ${rotulo}`);
  if (esperado.code !== undefined) assertEquals(corpo.code, esperado.code, rotulo);

  if (esperado.fieldPaths?.length) {
    const fields = (corpo.fields ?? []) as Array<{ path: string }>;
    assert(Array.isArray(fields) && fields.length > 0, `fields vazio — ${rotulo}`);
    for (const caminho of esperado.fieldPaths) {
      assert(
        fields.some((f) => f.path === caminho || f.path.startsWith(`${caminho}.`)),
        `fields não aponta "${caminho}" (veio ${JSON.stringify(fields.map((f) => f.path))})`
      );
    }
  }
  return corpo;
}

// ───────────────────────────── fakeEnv ─────────────────────────────

export interface FakeEnv {
  get: (nome: string) => string | undefined;
  /** Substitui `Deno.env.get` (para código que não recebe `env` por deps). Devolve o restaurador. */
  instalar: () => () => void;
}

export function fakeEnv(valores: Record<string, string | undefined> = {}): FakeEnv {
  const get = (nome: string) => (nome in valores ? valores[nome] : undefined);
  return {
    get,
    instalar: () => {
      const original = Deno.env.get;
      Deno.env.get = (nome: string) =>
        nome in valores ? valores[nome] : original.call(Deno.env, nome);
      return () => {
        Deno.env.get = original;
      };
    },
  };
}

// ───────────────────────────── signHmac ─────────────────────────────

/** Header de assinatura por provedor (o primeiro de `SIGNATURE_HEADERS` em webhook-auth). */
const HEADER_ASSINATURA: Record<string, string> = {
  whatsapp: 'x-hub-signature-256',
  bitrix24: 'x-bitrix-signature',
  bling: 'x-bling-signature-256',
  n8n: 'x-n8n-signature',
};

export interface OpcoesAssinatura {
  /** Epoch em ms; `null` omite o header de timestamp. Padrão: agora. */
  timestampMs?: number | null;
  /** `null` omite o nonce. Padrão: UUID novo. */
  nonce?: string | null;
  /** Prefixo `sha256=` (padrão: só no whatsapp e no n8n, como os provedores enviam). */
  prefixo?: boolean;
}

export async function hmacHex(segredo: string, corpo: string): Promise<string> {
  const chave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(segredo),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const assinatura = await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(corpo));
  return Array.from(new Uint8Array(assinatura), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function signHmac(
  segredo: string,
  corpo: string,
  provedor: string,
  opts: OpcoesAssinatura = {}
): Promise<Record<string, string>> {
  const header = HEADER_ASSINATURA[provedor] ?? 'x-signature';
  const prefixo = opts.prefixo ?? (provedor === 'whatsapp' || provedor === 'n8n');
  const hex = await hmacHex(segredo, corpo);
  const headers: Record<string, string> = { [header]: prefixo ? `sha256=${hex}` : hex };
  const ts = opts.timestampMs === undefined ? Date.now() : opts.timestampMs;
  if (ts !== null) headers['x-webhook-timestamp'] = String(Math.floor(ts / 1000));
  const nonce = opts.nonce === undefined ? crypto.randomUUID() : opts.nonce;
  if (nonce !== null) headers['x-webhook-nonce'] = nonce;
  return headers;
}

// ─────────────────────────── fakeSupabase ───────────────────────────

type Linha = Record<string, unknown>;
type ErroPg = { message: string; code?: string };
type Resposta = { data: unknown; error: ErroPg | null; count?: number | null };

export interface ChamadaFake {
  tipo: 'tabela' | 'rpc' | 'storage';
  alvo: string;
  operacao: string;
  args?: unknown;
  filtros: Array<[string, string, unknown]>;
}

export type RpcFake = (args: Record<string, unknown>) => unknown;

export interface OpcoesFakeSupabase {
  /** Estado inicial das tabelas (é copiado; o fake muta a própria cópia). */
  tabelas?: Record<string, Linha[]>;
  /** RPC simuladas. Retorne `{data, error}` ou o próprio `data`. */
  rpc?: Record<string, RpcFake>;
  /** Erro forçado por `tabela.operacao` (ex.: `asaas_payments.update`). */
  erros?: Record<string, ErroPg>;
  /** Colunas únicas por tabela: insert repetido devolve 23505. */
  unicos?: Record<string, string[]>;
  /** Mesclado em `client.auth` (ex.: `{ admin: { inviteUserByEmail } }`). */
  auth?: Record<string, unknown>;
}

export interface FakeSupabase {
  // deno-lint-ignore no-explicit-any
  client: SupabaseClient<any, any, any>;
  chamadas: ChamadaFake[];
  tabelas: Record<string, Linha[]>;
  /** Chamadas de uma tabela/RPC numa operação (ex.: `de('asaas_payments', 'update')`). */
  de: (alvo: string, operacao?: string) => ChamadaFake[];
}

function confere(linha: Linha, [coluna, op, valor]: [string, string, unknown]): boolean {
  const atual = linha[coluna];
  switch (op) {
    case 'eq':
      return atual === valor;
    case 'neq':
      return atual !== valor;
    case 'in':
      return Array.isArray(valor) && valor.includes(atual);
    case 'is':
      return atual === valor || (valor === null && atual === undefined);
    case 'gt':
      return (atual as number) > (valor as number);
    case 'gte':
      return (atual as number) >= (valor as number);
    case 'lt':
      return (atual as number) < (valor as number);
    case 'lte':
      return (atual as number) <= (valor as number);
    default:
      return true; // like/ilike/or/contains: o fake não restringe
  }
}

function resultadoRpc(retorno: unknown): Resposta {
  if (retorno && typeof retorno === 'object' && ('data' in retorno || 'error' in retorno)) {
    const r = retorno as Partial<Resposta>;
    return { data: r.data ?? null, error: r.error ?? null };
  }
  return { data: retorno ?? null, error: null };
}

function thenable(executar: () => Resposta) {
  const umaLinha = (obrigatoria: boolean) => {
    const r = executar();
    if (r.error) return Promise.resolve(r);
    const dado = Array.isArray(r.data) ? (r.data[0] ?? null) : r.data;
    if (obrigatoria && dado === null) {
      return Promise.resolve({
        data: null,
        error: {
          message: 'JSON object requested, multiple (or no) rows returned',
          code: 'PGRST116',
        },
      });
    }
    return Promise.resolve({ data: dado, error: null });
  };
  return {
    maybeSingle: () => umaLinha(false),
    single: () => umaLinha(true),
    then: <T>(ok: (r: Resposta) => T, falha?: (e: unknown) => T) =>
      Promise.resolve().then(executar).then(ok, falha),
  };
}

export function fakeSupabase(opts: OpcoesFakeSupabase = {}): FakeSupabase {
  const tabelas: Record<string, Linha[]> = {};
  for (const [nome, linhas] of Object.entries(opts.tabelas ?? {})) {
    tabelas[nome] = linhas.map((l) => ({ ...l }));
  }
  const chamadas: ChamadaFake[] = [];
  const linhasDe = (t: string) => (tabelas[t] ??= []);

  function consulta(tabela: string) {
    let operacao = 'select';
    let valores: Linha | Linha[] | undefined;
    let onConflict: string[] | undefined;
    let limite: number | undefined;
    const filtros: Array<[string, string, unknown]> = [];

    const executar = (): Resposta => {
      chamadas.push({
        tipo: 'tabela',
        alvo: tabela,
        operacao,
        args: valores,
        filtros: [...filtros],
      });
      const forcado = opts.erros?.[`${tabela}.${operacao}`];
      if (forcado) return { data: null, error: forcado };

      const todas = linhasDe(tabela);
      const filtradas = () => todas.filter((l) => filtros.every((f) => confere(l, f)));

      if (operacao === 'select') {
        const linhas = filtradas();
        return {
          data: limite === undefined ? linhas : linhas.slice(0, limite),
          error: null,
          count: linhas.length,
        };
      }
      if (operacao === 'insert' || operacao === 'upsert') {
        const novas = (Array.isArray(valores) ? valores : [valores ?? {}]).map((v) => ({ ...v }));
        const chaves = operacao === 'upsert' ? (onConflict ?? ['id']) : opts.unicos?.[tabela];
        const gravadas: Linha[] = [];
        for (const nova of novas) {
          const existente = chaves
            ? todas.find((l) => chaves.every((c) => l[c] !== undefined && l[c] === nova[c]))
            : undefined;
          if (existente && operacao === 'insert') {
            return { data: null, error: { message: 'duplicate key value', code: '23505' } };
          }
          if (existente) {
            Object.assign(existente, nova);
            gravadas.push(existente);
          } else {
            const linha = { id: crypto.randomUUID(), ...nova };
            todas.push(linha);
            gravadas.push(linha);
          }
        }
        return { data: gravadas, error: null };
      }
      if (operacao === 'update') {
        const alvo = filtradas();
        for (const l of alvo) Object.assign(l, valores);
        return { data: alvo, error: null };
      }
      if (operacao === 'delete') {
        const alvo = new Set(filtradas());
        tabelas[tabela] = todas.filter((l) => !alvo.has(l));
        return { data: [...alvo], error: null };
      }
      return { data: null, error: null };
    };

    const filtro = (op: string) => (coluna: string, valor: unknown) => {
      filtros.push([coluna, op, valor]);
      return construtor;
    };
    const encadeia = () => construtor;
    const construtor = {
      select: (_colunas?: string, _o?: unknown) => construtor,
      insert: (v: Linha | Linha[]) => ((operacao = 'insert'), (valores = v), construtor),
      upsert: (v: Linha | Linha[], o?: { onConflict?: string }) => (
        (operacao = 'upsert'),
        (valores = v),
        (onConflict = o?.onConflict?.split(',').map((s) => s.trim())),
        construtor
      ),
      update: (v: Linha) => ((operacao = 'update'), (valores = v), construtor),
      delete: () => ((operacao = 'delete'), construtor),
      eq: filtro('eq'),
      neq: filtro('neq'),
      in: filtro('in'),
      is: filtro('is'),
      gt: filtro('gt'),
      gte: filtro('gte'),
      lt: filtro('lt'),
      lte: filtro('lte'),
      like: filtro('like'),
      ilike: filtro('ilike'),
      contains: filtro('contains'),
      or: encadeia,
      not: encadeia,
      filter: encadeia,
      match: encadeia,
      order: encadeia,
      range: encadeia,
      limit: (n: number) => ((limite = n), construtor),
      ...thenable(executar),
    };
    return construtor;
  }

  const client = {
    from: (tabela: string) => consulta(tabela),
    rpc: (nome: string, args: Record<string, unknown> = {}) =>
      thenable(() => {
        chamadas.push({ tipo: 'rpc', alvo: nome, operacao: 'rpc', args, filtros: [] });
        const impl = opts.rpc?.[nome];
        if (!impl) return { data: null, error: { message: `rpc ${nome} não simulada no fake` } };
        return resultadoRpc(impl(args));
      }),
    storage: {
      from: (bucket: string) => ({
        upload: (caminho: string, arquivo: unknown, o?: unknown) => {
          chamadas.push({
            tipo: 'storage',
            alvo: bucket,
            operacao: 'upload',
            args: { caminho, arquivo, o },
            filtros: [],
          });
          const forcado = opts.erros?.[`storage.${bucket}.upload`];
          return Promise.resolve(
            forcado ? { data: null, error: forcado } : { data: { path: caminho }, error: null }
          );
        },
        createSignedUrl: (caminho: string, segundos: number) => {
          chamadas.push({
            tipo: 'storage',
            alvo: bucket,
            operacao: 'createSignedUrl',
            args: { caminho, segundos },
            filtros: [],
          });
          const forcado = opts.erros?.[`storage.${bucket}.createSignedUrl`];
          return Promise.resolve(
            forcado
              ? { data: null, error: forcado }
              : {
                  data: {
                    signedUrl: `https://storage.exemplo.invalido/${bucket}/${caminho}?token=t`,
                  },
                  error: null,
                }
          );
        },
        remove: (caminhos: string[]) => {
          chamadas.push({
            tipo: 'storage',
            alvo: bucket,
            operacao: 'remove',
            args: caminhos,
            filtros: [],
          });
          return Promise.resolve({ data: [], error: null });
        },
      }),
    },
    auth: { ...(opts.auth ?? {}) },
  };

  return {
    // deno-lint-ignore no-explicit-any
    client: client as unknown as SupabaseClient<any, any, any>,
    chamadas,
    tabelas,
    de: (alvo, operacao) =>
      chamadas.filter(
        (c) => c.alvo === alvo && (operacao === undefined || c.operacao === operacao)
      ),
  };
}

// ───────────────────── RPCs padrão dos webhooks ─────────────────────

export interface OpcoesRpcWebhook {
  /** `false` simula o limite estourado (429). */
  rateLimitPermitido?: boolean;
}

/**
 * `rate_limit_check` + `webhook_claim`/`mark_success`/`mark_failure` com a
 * mesma semântica das RPCs do banco: um `externalId` já concluído volta com
 * `already_processed=true` — é o que permite provar replay idempotente.
 */
export function rpcsWebhook(opts: OpcoesRpcWebhook = {}): Record<string, RpcFake> {
  const claims = new Map<string, { id: string; status: string; attempts: number }>();
  const porId = new Map<string, { id: string; status: string; attempts: number }>();
  return {
    rate_limit_check: () => [{ permitido: opts.rateLimitPermitido ?? true, contagem: 1 }],
    webhook_claim: (args) => {
      const chave = `${args.p_source}:${args.p_external_id}`;
      const existente = claims.get(chave);
      if (existente && existente.status === 'success') {
        return [{ ...existente, already_processed: true }];
      }
      const claim = existente ?? { id: crypto.randomUUID(), status: 'processing', attempts: 0 };
      claim.attempts += 1;
      claims.set(chave, claim);
      porId.set(claim.id, claim);
      return [{ ...claim, already_processed: false }];
    },
    webhook_mark_success: (args) => {
      const claim = porId.get(String(args.p_id));
      if (claim) claim.status = 'success';
      return null;
    },
    webhook_mark_failure: (args) => {
      const claim = porId.get(String(args.p_id));
      if (claim) claim.status = args.p_retryable ? 'retrying' : 'dead';
      return [
        {
          status: claim?.status ?? 'dead',
          will_retry: Boolean(args.p_retryable),
          next_retry_at: null,
          dlq_id: null,
        },
      ];
    },
  };
}
