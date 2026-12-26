import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const EMPRESA = '11111111-1111-4111-8111-111111111111';

Deno.env.set('SUPABASE_URL', 'http://localhost:54321');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'sr');

/** A função registra o handler direto no `Deno.serve`: captura em vez de abrir porta. */
let handler: (req: Request) => Response | Promise<Response>;
const serveOriginal = Deno.serve;
Deno.serve = ((h: typeof handler) => {
  handler = h;
  return {} as Deno.HttpServer;
}) as typeof Deno.serve;
await import('./index.ts');
Deno.serve = serveOriginal;

const rejeicao = {
  catalogo: 'icms',
  identificador: 'SP',
  campo: 'aliquota',
  motivo: 'fora_da_faixa',
  severidade: 'critico',
};

/** Registra uma rejeição que já existe, com o usuário no papel informado. */
async function registrar(papel: string) {
  const original = globalThis.fetch;
  const updates: Record<string, unknown>[] = [];
  const json = (corpo: unknown) =>
    new Response(JSON.stringify(corpo), { headers: { 'content-type': 'application/json' } });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('/auth/v1/')) return json({ id: 'u-1' });
    if (url.includes('/rpc/has_role')) return json(JSON.parse(String(init?.body))._role === papel);
    if (url.includes('/user_empresas')) return json([{ empresa_id: EMPRESA, ativo: true }]);
    if (url.includes('/overlay_rejeicoes_auditoria')) {
      if (init?.method === 'PATCH') {
        updates.push(JSON.parse(String(init.body)));
        return json([]);
      }
      return json([{ id: 'r-1', ocorrencias: 1, ...rejeicao }]);
    }
    return json([]);
  }) as typeof fetch;
  try {
    const resposta = await handler(
      new Request('http://localhost/overlay-rejeicoes-auditoria', {
        method: 'POST',
        headers: { Authorization: 'Bearer jwt' },
        body: JSON.stringify({
          acao: 'registrar',
          empresaId: EMPRESA,
          referencia: '2026-12-01',
          rejeicoes: [rejeicao],
        }),
      })
    );
    await resposta.body?.cancel();
    return { status: resposta.status, updates };
  } finally {
    globalThis.fetch = original;
  }
}

Deno.test('overlay-auditoria: financeiro registra e a reincidência reabre', async () => {
  const r = await registrar('financeiro');
  assertEquals(r.status, 200);
  assertEquals(r.updates.length, 1);
  assertEquals(r.updates[0].resolvido_em, null);
  assertEquals(r.updates[0].resolvido_por, null);
  assertEquals(r.updates[0].ocorrencias, 2);
});

Deno.test('overlay-auditoria: manager, fora da RLS, é 403', async () => {
  const r = await registrar('manager');
  assertEquals(r.status, 403);
  assertEquals(r.updates.length, 0);
});
