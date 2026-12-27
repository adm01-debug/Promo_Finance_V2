// Porta real da função: a decisão de quem vendeu é recusada antes de gravar.
import { assertEquals } from 'jsr:@std/assert@1';

const URL_BASE = 'https://projeto.test';
const ANALISE = '11111111-1111-4111-8111-111111111111';
const EMPRESA = '22222222-2222-4222-8222-222222222222';

interface Cenario {
  vendedor: string | null;
  emailConta: string;
  emailsAcesso?: string[];
  erroAcesso?: boolean;
}

async function chamar(cenario: Cenario, corpo: Record<string, unknown>) {
  const env: Record<string, string> = {
    SUPABASE_URL: URL_BASE,
    SUPABASE_ANON_KEY: 'anon',
    SUPABASE_SERVICE_ROLE_KEY: 'servico',
  };
  // O ambiente é do processo inteiro: os outros testes não podem herdar este.
  const anterior = Object.keys(env).map((k) => [k, Deno.env.get(k)] as const);
  for (const [k, v] of Object.entries(env)) Deno.env.set(k, v);

  const escritas: string[] = [];
  const json = (corpoResposta: unknown, status = 200) =>
    new Response(JSON.stringify(corpoResposta), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = ((entrada: string | URL | Request, init?: RequestInit) => {
    const req = new Request(entrada, init);
    const url = new URL(req.url);
    if (url.origin !== URL_BASE) return Promise.resolve(json({}));
    if (url.pathname === '/auth/v1/user') {
      return Promise.resolve(json({ id: 'u1', email: cenario.emailConta, aud: 'authenticated' }));
    }
    const tabela = url.pathname.split('/').pop() ?? '';
    if (req.method !== 'GET' && tabela === 'analises_credito') escritas.push(req.method);
    if (url.pathname.includes('/rpc/')) escritas.push(`rpc ${tabela}`);
    const linhas: Record<string, unknown> = {
      user_roles: [{ role: 'financeiro', expires_at: null }],
      user_empresas: [{ empresa_id: EMPRESA }],
      acesso_usuario: (cenario.emailsAcesso ?? []).map((email) => ({ email })),
      analises_credito: {
        id: ANALISE,
        status: 'pendente',
        empresa_id: EMPRESA,
        vendedor_email: cenario.vendedor,
        cliente_novo: false,
        referencia_externa: 'p1',
      },
    };
    if (tabela === 'acesso_usuario' && cenario.erroAcesso) {
      return Promise.resolve(json({ message: 'indisponível' }, 500));
    }
    return Promise.resolve(json(linhas[tabela] ?? []));
  }) as typeof fetch;

  let handler: ((req: Request) => Promise<Response>) | undefined;
  const serveOriginal = Deno.serve;
  Object.defineProperty(Deno, 'serve', {
    configurable: true,
    writable: true,
    value: (h: (req: Request) => Promise<Response>) => {
      handler = h;
    },
  });
  try {
    await import(`./index.ts?caso=${crypto.randomUUID()}`);
    const resposta = await handler!(
      new Request(`${URL_BASE}/functions/v1/credito-analise`, {
        method: 'POST',
        headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
        body: JSON.stringify({ analise_id: ANALISE, ...corpo }),
      })
    );
    return { status: resposta.status, erro: (await resposta.json()).error, escritas };
  } finally {
    globalThis.fetch = fetchOriginal;
    for (const [k, v] of anterior) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
    Object.defineProperty(Deno, 'serve', {
      configurable: true,
      writable: true,
      value: serveOriginal,
    });
  }
}

const recusar = {
  action: 'decidir',
  decisao: 'reprovado',
  motivo_recusa: 'margem',
  parecer: 'margem baixa',
};
const opcoes = { sanitizeResources: false, sanitizeOps: false };

Deno.test({
  name: 'credito-analise: quem vendeu não decide nem muda o modo fiscal',
  ...opcoes,
  fn: async () => {
    const vendedor = { vendedor: 'Ana@promo.com', emailConta: 'ana@promo.com' };
    assertEquals(await chamar(vendedor, recusar), {
      status: 403,
      erro: 'vendedor_nao_decide',
      escritas: [],
    });
    const modo = {
      action: 'alterar_modo_fiscal',
      modo_fiscal: 'venda_na_saida',
      motivo: 'x',
      declaro_nao_ser_vendedor: true,
    };
    assertEquals(await chamar(vendedor, modo), {
      status: 403,
      erro: 'vendedor_nao_decide',
      escritas: [],
    });
  },
});

Deno.test({
  name: 'credito-analise: reconhece o vendedor pelo e-mail do cadastro de acesso',
  ...opcoes,
  fn: async () => {
    const r = await chamar(
      { vendedor: 'ana@promo.com', emailConta: 'ana@gmail.com', emailsAcesso: ['ana@promo.com'] },
      recusar
    );
    assertEquals([r.status, r.erro, r.escritas], [403, 'vendedor_nao_decide', []]);
  },
});

Deno.test({
  name: 'credito-analise: pedido sem vendedor pede declaração; com ela, grava',
  ...opcoes,
  fn: async () => {
    const semVendedor = { vendedor: null, emailConta: 'bia@promo.com' };
    const r = await chamar(semVendedor, recusar);
    assertEquals([r.status, r.erro, r.escritas], [409, 'vendedor_nao_identificado', []]);
    const ok = await chamar(semVendedor, { ...recusar, declaro_nao_ser_vendedor: true });
    assertEquals([ok.status, ok.escritas[0]], [200, 'PATCH']);
  },
});

Deno.test({
  name: 'credito-analise: outra pessoa decide; sem conseguir conferir, ninguém decide',
  ...opcoes,
  fn: async () => {
    const outra = { vendedor: 'ana@promo.com', emailConta: 'bia@promo.com' };
    assertEquals((await chamar(outra, recusar)).status, 200);
    const falhou = await chamar({ ...outra, erroAcesso: true }, recusar);
    assertEquals([falhou.status >= 500, falhou.escritas], [true, []]);
  },
});
