import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { expectProblem, fakeSupabase, invoke } from '../_shared/testing/contract-harness.ts';
import { createHandler, type HandlerDeps } from './index.ts';

const T = '11111111-1111-4111-8111-111111111111';
const CP = '22222222-2222-4222-8222-222222222222';
const CR = '33333333-3333-4333-8333-333333333333';

function cenario(
  opts: { userId?: string | null; erroRpc?: { message: string; code?: string } } = {}
) {
  const responder = () => (opts.erroRpc ? { data: null, error: opts.erroRpc } : { data: null });
  const banco = fakeSupabase({
    rpc: { confirmar_conciliacao_manual: responder, desfazer_conciliacao_manual: responder },
  });
  const deps: HandlerDeps = {
    verifyJwt: async () => ({ userId: opts.userId === undefined ? 'user-1' : opts.userId }),
    admin: banco.client,
  };
  const rpcs = () => banco.chamadas.filter((c) => c.tipo === 'rpc');
  return { handler: createHandler(deps), banco, rpcs };
}

const autenticado: Record<string, string> = { Authorization: 'Bearer valid' };
const chamar = (handler: ReturnType<typeof createHandler>, body: unknown, headers = autenticado) =>
  invoke(handler, { body, headers });

Deno.test('conciliacao-proxy: 401 sem Authorization', async () => {
  const { handler } = cenario();
  assertEquals((await chamar(handler, { action: 'desfazer', transacaoId: T }, {})).status, 401);
});

Deno.test('conciliacao-proxy: 401 com JWT inválido', async () => {
  const { handler } = cenario({ userId: null });
  const r = await chamar(handler, { action: 'desfazer', transacaoId: T });
  assertEquals(r.status, 401);
  assertEquals(r.corpo.error, 'Unauthorized');
});

Deno.test('conciliacao-proxy: 405 em GET', async () => {
  const { handler } = cenario();
  assertEquals((await invoke(handler, { method: 'GET' })).status, 405);
});

Deno.test('conciliacao-proxy: 422 se transacaoId não for UUID', async () => {
  const { handler } = cenario();
  expectProblem(await chamar(handler, { action: 'desfazer', transacaoId: 'abc' }), {
    status: 422,
    code: 'VALIDATION_ERROR',
    fieldPaths: ['transacaoId'],
  });
});

Deno.test('conciliacao-proxy: 422 quando contaPagarId inválido', async () => {
  const { handler } = cenario();
  expectProblem(
    await chamar(handler, { action: 'confirmar', transacaoId: T, contaPagarId: 'bad' }),
    { status: 422, code: 'VALIDATION_ERROR', fieldPaths: ['contaPagarId'] }
  );
});

Deno.test('conciliacao-proxy: 422 com JSON malformado', async () => {
  const { handler } = cenario();
  expectProblem(await invoke(handler, { rawBody: '{"action":', headers: autenticado }), {
    status: 422,
    code: 'VALIDATION_ERROR',
    fieldPaths: ['$'],
  });
});

Deno.test('conciliacao-proxy: sucesso confirmar encaminha args completos', async () => {
  const { handler, rpcs } = cenario();
  const r = await chamar(handler, {
    action: 'confirmar',
    transacaoId: T,
    contaPagarId: CP,
    contaReceberId: CR,
    ajusteCentavos: 150,
  });
  assertEquals(r.status, 200);
  assertEquals(r.corpo, { ok: true });
  assertEquals(rpcs()[0].alvo, 'confirmar_conciliacao_manual');
  assertEquals(rpcs()[0].args, {
    p_transacao_id: T,
    p_user_id: 'user-1',
    p_conta_pagar_id: CP,
    p_conta_receber_id: CR,
    p_ajuste_centavos: 150,
    p_metadados: {},
  });
});

Deno.test('conciliacao-proxy: confirmar com ajuste ausente vira 0', async () => {
  const { handler, rpcs } = cenario();
  await chamar(handler, { action: 'confirmar', transacaoId: T, contaPagarId: CP });
  const args = rpcs()[0].args as Record<string, unknown>;
  assertEquals(args.p_ajuste_centavos, 0);
  assertEquals(args.p_user_id, 'user-1');
  assertEquals(args.p_conta_receber_id, null);
});

Deno.test('conciliacao-proxy: aceita ajuste fracionario (o valor trafega em reais)', async () => {
  // O schema exigia `.int()` e devolvia 400 justamente para o payload que a
  // tolerancia de centavos produz: apesar do nome do campo, o valor vem em
  // reais (`-0.03`), e a RPC o soma direto em `valor_pago`.
  const { handler, rpcs } = cenario();
  const r = await chamar(handler, {
    action: 'confirmar',
    transacaoId: T,
    contaPagarId: CP,
    ajusteCentavos: -0.03,
  });
  assertEquals(r.status, 200);
  assertEquals((rpcs()[0].args as Record<string, unknown>).p_ajuste_centavos, -0.03);
});

Deno.test('conciliacao-proxy: encaminha os metadados de compensacao para a RPC', async () => {
  // Antes estes campos eram gravados pelo cliente num UPDATE separado, depois
  // do COMMIT da conciliacao: se ele falhasse, a transacao ficava confirmada
  // sem registro do porque do ajuste. Agora viajam no mesmo COMMIT.
  const { handler, rpcs } = cenario();
  const metadados = {
    regra_id: null,
    compensacao_valor: -0.03,
    compensacao_motivo: 'Tolerancia configurada',
    compensacao_classificacao: 'Desconto',
    compensacao_regra: 'Ajuste automatico de centavos',
    compensacao_evidencia_url: null,
  };
  const r = await chamar(handler, {
    action: 'confirmar',
    transacaoId: T,
    contaPagarId: CP,
    ajusteCentavos: -0.03,
    metadados,
  });
  assertEquals(r.status, 200);
  assertEquals((rpcs()[0].args as Record<string, unknown>).p_metadados, metadados);
});

Deno.test('conciliacao-proxy: 422 quando os metadados trazem chave desconhecida', async () => {
  // `.strict()`: campo fora do contrato e descartado em silencio pela RPC seria
  // exatamente o tipo de perda que a Etapa 21 veio fechar.
  const { handler } = cenario();
  expectProblem(
    await chamar(handler, {
      action: 'confirmar',
      transacaoId: T,
      contaPagarId: CP,
      metadados: { compensacao_motivoo: 'typo' },
    }),
    { status: 422, code: 'VALIDATION_ERROR', fieldPaths: ['metadados'] }
  );
});

Deno.test('conciliacao-proxy: sucesso desfazer chama RPC correta', async () => {
  const { handler, rpcs } = cenario();
  const r = await chamar(handler, { action: 'desfazer', transacaoId: T });
  assertEquals(r.status, 200);
  assertEquals(rpcs()[0].alvo, 'desfazer_conciliacao_manual');
  assertEquals(rpcs()[0].args, { p_transacao_id: T, p_user_id: 'user-1' });
});

Deno.test('conciliacao-proxy: erro do RPC vira 400 e fica na trilha de auditoria', async () => {
  // O supabase-js devolve PostgrestError, que estende Error.
  const erroRpc = Object.assign(new Error('conflito'), { code: 'P0001' });
  const { handler, banco } = cenario({ erroRpc });
  const r = await chamar(handler, { action: 'desfazer', transacaoId: T });
  assertEquals(r.status, 400);
  assertEquals(r.corpo.error, 'conflito');
  assertEquals(banco.de('audit_logs', 'insert').length > 0, true);
});

Deno.test('conciliacao-proxy: ação desconhecida retorna 422', async () => {
  // Ação fora do enum é violação de schema como qualquer outra: o `action`
  // nunca chega ao switch, o Zod barra antes. Por isso 422 e não o 400 de
  // `unknown_action`, que só alcança ação válida no schema e sem branch.
  const { handler } = cenario();
  expectProblem(await chamar(handler, { action: 'outra', transacaoId: T }), {
    status: 422,
    code: 'VALIDATION_ERROR',
  });
});
