/**
 * E-174: harness dos testes de retrocompatibilidade v1 → v2 (só testes).
 *
 * Roda o handler real com um PostgREST falso no `fetch` e registra toda
 * chamada ao banco (tabela/RPC, método, filtros e corpo). O `compat_test.ts`
 * de cada função versionada executa a fixture congelada v1 e a v2
 * equivalente e exige o MESMO efeito no banco — v1 que deixa de produzir o
 * efeito da v2 quebra cliente antigo sem nenhum 4xx para avisar.
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

export interface ChamadaDb {
  metodo: string;
  recurso: string;
  filtros: string;
  corpo: unknown;
}

export interface FixtureCompat {
  descricao: string;
  /** Headers enviados nas duas chamadas (auth etc.). */
  headers: Record<string, string>;
  /** Payload v1 congelado: nunca editar para fazer o teste passar. */
  v1: unknown;
  /** O mesmo evento no contrato v2 (resultado de upgradeV1toV2). */
  v2: unknown;
  /** Linhas que o banco falso devolve por tabela (GET). */
  linhas?: Record<string, unknown>;
  /** O que o banco falso devolve ao gravar (`insert().select()`), por tabela. */
  retornos?: Record<string, unknown>;
  /** Efeitos que a v1 tem de produzir, como "PATCH asaas_payments". */
  efeitos?: string[];
}

function urlDe(input: string | URL | Request): URL {
  if (typeof input === 'string') return new URL(input);
  return input instanceof URL ? input : new URL(input.url);
}

function corpoJson(texto: string | null): unknown {
  if (!texto) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

function json(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Executa `handler` com o banco falso e devolve status, corpo e chamadas. */
export async function executarComBancoFalso(
  handler: (req: Request) => Promise<Response>,
  req: Request,
  linhas: Record<string, unknown> = {},
  retornos: Record<string, unknown> = {}
): Promise<{ status: number; corpo: unknown; chamadas: ChamadaDb[]; headers: Headers }> {
  const chamadas: ChamadaDb[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = urlDe(input);
    const metodo = (
      init?.method ?? (input instanceof Request ? input.method : 'GET')
    ).toUpperCase();
    const bruto =
      typeof init?.body === 'string'
        ? init.body
        : input instanceof Request
          ? await input.clone().text()
          : null;
    const recurso = url.pathname.replace(/^\/rest\/v1\//, '');
    const filtros = [...url.searchParams.entries()]
      .map(([k, v]) => `${k}=${v}`)
      .sort()
      .join('&');
    chamadas.push({ metodo, recurso, filtros, corpo: corpoJson(bruto) });

    if (recurso === 'rpc/rate_limit_check') {
      return json({ permitido: true, contagem: 1 });
    }
    if (recurso === 'rpc/webhook_claim') {
      return json([
        {
          id: 'claim-1',
          status: 'processing',
          attempts: 1,
          already_processed: false,
        },
      ]);
    }
    if (recurso.startsWith('rpc/')) return json(null);
    if (metodo === 'GET') return json(linhas[recurso] ?? null);
    return json(retornos[recurso] ?? null, 201);
  };
  try {
    const res = await handler(req);
    return {
      status: res.status,
      corpo: await res.json().catch(() => null),
      chamadas,
      headers: res.headers,
    };
  } finally {
    globalThis.fetch = original;
  }
}

/** Lê as fixtures `__contracts__/v1/*.json` de uma função. */
export async function lerFixtures(base: URL): Promise<Array<[string, FixtureCompat]>> {
  const dir = new URL('./__contracts__/v1/', base);
  const nomes: string[] = [];
  for await (const e of Deno.readDir(dir)) {
    if (e.isFile && e.name.endsWith('.json')) nomes.push(e.name);
  }
  nomes.sort();
  const fixtures: Array<[string, FixtureCompat]> = [];
  for (const nome of nomes) {
    fixtures.push([nome, JSON.parse(await Deno.readTextFile(new URL(nome, dir)))]);
  }
  return fixtures;
}

/**
 * Remove o que legitimamente difere entre as duas execuções: o corpo bruto
 * persistido no claim (a v2 carrega o id explícito) e carimbos de horário.
 */
export function normalizar(chamadas: ChamadaDb[]): ChamadaDb[] {
  const limpar = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(limpar);
    if (v && typeof v === 'object') {
      const saida: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v)) {
        if (k === 'p_payload' || k === 'updated_at' || k === 'created_at') {
          continue;
        }
        saida[k] = limpar(val);
      }
      return saida;
    }
    return v;
  };
  return (
    chamadas
      // Telemetria: carrega request_id e duração, diferentes a cada execução.
      .filter((c) => c.recurso !== 'edge_function_logs')
      .map((c) => ({ ...c, corpo: limpar(c.corpo) }))
  );
}

/** Registra o teste de compat de uma função a partir das fixtures dela. */
export function registrarTesteCompat(opcoes: {
  funcao: string;
  handler: (req: Request) => Promise<Response>;
  base: URL;
  env: Record<string, string>;
  /** Headers que dependem do corpo enviado (HMAC). */
  autenticar?: (corpoBruto: string) => Promise<Record<string, string>>;
  /** Status de sucesso da função (padrão 200). */
  sucesso?: number;
  /** `false` quando a idempotência é por chave única da tabela, sem `webhook_claim`. */
  exigeClaim?: boolean;
}): void {
  Deno.test({
    name: `${opcoes.funcao}: fixture v1 congelada tem o mesmo efeito da v2 (E-174)`,
    sanitizeOps: false,
    sanitizeResources: false,
    async fn() {
      // Guarda o valor anterior: `Deno.env.delete` no finally apagava variáveis
      // que existiam antes (SUPABASE_URL/SERVICE_ROLE_KEY) e derrubava o
      // compat_test seguinte no mesmo worker com "supabaseUrl is required".
      const anterior = new Map<string, string | undefined>();
      for (const [k, v] of Object.entries(opcoes.env)) {
        anterior.set(k, Deno.env.get(k));
        Deno.env.set(k, v);
      }
      try {
        const fixtures = await lerFixtures(opcoes.base);
        assert(fixtures.length > 0, `${opcoes.funcao}: nenhuma fixture em __contracts__/v1`);
        for (const [nome, fx] of fixtures) {
          const monta = async (corpo: unknown, extra: Record<string, string>) => {
            const bruto = JSON.stringify(corpo);
            return new Request(`http://localhost/${opcoes.funcao}`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...fx.headers,
                ...(await opcoes.autenticar?.(bruto)),
                ...extra,
              },
              body: bruto,
            });
          };
          const sucesso = opcoes.sucesso ?? 200;
          const v1 = await executarComBancoFalso(
            opcoes.handler,
            await monta(fx.v1, {}),
            fx.linhas,
            fx.retornos
          );
          const v2 = await executarComBancoFalso(
            opcoes.handler,
            await monta(fx.v2, { 'x-contract-version': 'v2' }),
            fx.linhas,
            fx.retornos
          );
          assertEquals(
            v1.status,
            sucesso,
            `${nome}: v1 deixou de ser aceita (${JSON.stringify(v1.corpo)})`
          );
          assertEquals(v2.status, sucesso, `${nome}: v2 recusada (${JSON.stringify(v2.corpo)})`);
          // Durante a descontinuação a v1 avisa; a v2 não.
          assertEquals(v1.headers.get('x-contract-version'), 'v1', `${nome}: versão na resposta`);
          assert(v1.headers.has('deprecation'), `${nome}: v1 sem aviso de descontinuação`);
          assertEquals(v2.headers.get('x-contract-version'), 'v2', `${nome}: versão na resposta`);
          assertEquals(v2.headers.has('deprecation'), false, `${nome}: v2 marcada como antiga`);
          if (opcoes.exigeClaim ?? true) {
            assert(
              v1.chamadas.some((c) => c.recurso === 'rpc/webhook_claim'),
              `${nome}: v1 não passou pela idempotência`
            );
          }
          for (const efeito of fx.efeitos ?? []) {
            assert(
              v1.chamadas.some((c) => `${c.metodo} ${c.recurso}` === efeito),
              `${nome}: v1 não produziu "${efeito}"`
            );
          }
          assertEquals(
            normalizar(v1.chamadas),
            normalizar(v2.chamadas),
            `${nome}: v1 e v2 produziram efeitos diferentes no banco`
          );
        }
      } finally {
        for (const [k, v] of anterior) {
          if (v === undefined) Deno.env.delete(k);
          else Deno.env.set(k, v);
        }
      }
    },
  });
}
