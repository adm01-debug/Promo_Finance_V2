import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { fakeEnv, fakeSupabase, invoke } from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

const INSIGHTS = { sentimento: 'negativo', resumo: 'Cliente adia', proxima_acao: 'Ligar' };

function respostaOpenAi() {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: JSON.stringify(INSIGHTS) } }] }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}

interface CenarioOpts {
  registro?: { id: string; empresa_id: string | null } | null;
  vinculo?: { empresaIds: string[] } | { negado: number };
}

function cenario(opts: CenarioOpts = {}) {
  const banco = fakeSupabase({
    rpc: { rate_limit_check: () => ({ allowed: true, count: 1, limit: 10, retry_after: 0 }) },
    tabelas: {
      historico_cobranca_whatsapp:
        opts.registro === null ? [] : [opts.registro ?? { id: 'cob-1', empresa_id: 'empresa-1' }],
    },
  });
  const iaChamada: string[] = [];
  const vinculos: Array<[string, string | null | undefined]> = [];
  const handler = createHandler({
    supabase: () => banco.client,
    env: fakeEnv({ DEEPSEEK_API_KEY: 'sk-teste' }).get,
    autorizar: async (req) =>
      req.headers.get('authorization') === 'Bearer interno'
        ? { ok: true, dados: { origem: 'interna', userId: null } }
        : { ok: true, dados: { origem: 'usuario', userId: 'user-1' } },
    verificarVinculo: async (userId, empresaId) => {
      vinculos.push([userId, empresaId]);
      if (opts.vinculo && 'negado' in opts.vinculo) {
        return {
          ok: false,
          resposta: new Response(JSON.stringify({ code: 'FORBIDDEN' }), {
            status: opts.vinculo.negado,
          }),
        };
      }
      return {
        ok: true,
        dados: {
          empresaId: String(empresaId),
          empresaIds: opts.vinculo ? opts.vinculo.empresaIds : [String(empresaId)],
        },
      };
    },
    fetch: (async (url: string) => {
      iaChamada.push(String(url));
      return respostaOpenAi();
    }) as unknown as typeof fetch,
  } as Parameters<typeof createHandler>[0]);
  return { handler, banco, iaChamada, vinculos };
}

const corpo = { record: { id: 'cob-1', mensagem: 'Não consigo pagar agora' } };
const comoUsuario = { Authorization: 'Bearer jwt-usuario' };
const comoInterno = { Authorization: 'Bearer interno' };

Deno.test('whatsapp-ai-analyzer: usuário de outra empresa recebe 403 e não gasta IA', async () => {
  const { handler, banco, iaChamada } = cenario({ vinculo: { negado: 403 } });
  const r = await invoke(handler, { body: corpo, headers: comoUsuario });
  assertEquals(r.status, 403);
  assertEquals(banco.de('historico_cobranca_whatsapp', 'update'), []);
  assertEquals(iaChamada, []);
});

Deno.test('whatsapp-ai-analyzer: usuário vinculado atualiza com filtro de empresa', async () => {
  const { handler, banco, iaChamada, vinculos } = cenario({
    registro: { id: 'cob-1', empresa_id: 'empresa-9' },
    vinculo: { empresaIds: ['empresa-7', 'empresa-9'] },
  });
  const r = await invoke(handler, { body: corpo, headers: comoUsuario });
  assertEquals(r.status, 200);
  assertEquals(r.corpo.insights, INSIGHTS);
  assertEquals(vinculos, [['user-1', 'empresa-9']]);

  const updates = banco.de('historico_cobranca_whatsapp', 'update');
  assertEquals(updates.length, 1);
  assertEquals(updates[0].args, {
    ia_sentimento: 'negativo',
    ia_resumo: 'Cliente adia',
    ia_proxima_acao: 'Ligar',
  });
  // O UPDATE tem de carregar a empresa: service_role ignora RLS.
  assertEquals(updates[0].filtros, [
    ['id', 'eq', 'cob-1'],
    ['empresa_id', 'in', ['empresa-7', 'empresa-9']],
  ]);
  assertEquals(iaChamada.length, 1);
});

Deno.test('whatsapp-ai-analyzer: registro inexistente é 404', async () => {
  const { handler, banco, iaChamada } = cenario({ registro: null });
  const r = await invoke(handler, { body: corpo, headers: comoUsuario });
  assertEquals(r.status, 404);
  assertEquals(banco.de('historico_cobranca_whatsapp', 'update'), []);
  assertEquals(iaChamada, []);
});

Deno.test('whatsapp-ai-analyzer: registro sem empresa_id é 403', async () => {
  const { handler, banco, iaChamada } = cenario({
    registro: { id: 'cob-1', empresa_id: null },
  });
  const r = await invoke(handler, { body: corpo, headers: comoUsuario });
  assertEquals(r.status, 403);
  assertEquals(banco.de('historico_cobranca_whatsapp', 'update'), []);
  assertEquals(iaChamada, []);
});

Deno.test('whatsapp-ai-analyzer: chamada interna não consulta vínculo', async () => {
  const { handler, banco, iaChamada, vinculos } = cenario();
  const r = await invoke(handler, { body: corpo, headers: comoInterno });
  assertEquals(r.status, 200);
  assertEquals(vinculos, []);
  assertEquals(banco.de('historico_cobranca_whatsapp', 'update').length, 1);
  assertEquals(iaChamada.length, 1);
});

Deno.test('whatsapp-ai-analyzer: empresa trocada entre SELECT e UPDATE vira 409', async () => {
  const { handler } = cenario({
    registro: { id: 'cob-1', empresa_id: 'empresa-2' },
    vinculo: { empresaIds: ['empresa-1'] },
  });
  const r = await invoke(handler, { body: corpo, headers: comoUsuario });
  assertEquals(r.status, 409);
});
