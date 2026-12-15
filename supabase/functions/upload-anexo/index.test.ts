import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { fakeSupabase, invoke } from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

const ENTIDADE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USUARIO = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function cenario(opts: { autenticado?: boolean; papel?: string } = {}) {
  const banco = fakeSupabase({
    tabelas: {
      contas_pagar: [{ id: ENTIDADE, empresa_id: 'empresa-1' }],
      user_empresas: [
        {
          user_id: USUARIO,
          empresa_id: 'empresa-1',
          ativo: true,
          role: opts.papel ?? 'financeiro',
        },
      ],
    },
  });
  const handler = createHandler({
    exigirUsuario: async () =>
      opts.autenticado === false
        ? { ok: false, resposta: new Response(null, { status: 401 }) }
        : {
            ok: true,
            dados: { userId: USUARIO, email: 'u@e.test', token: 't', clientDoUsuario: {} as never },
          },
    supabase: () => banco.client,
  });
  return { handler, banco };
}

const pdf = (conteudo = '%PDF-1.4\n%fim\n', tipo = 'application/pdf') =>
  new File([conteudo], 'nota.pdf', { type: tipo });

function form(campos: {
  arquivo?: File | string;
  entidade_tipo?: string;
  entidade_id?: string;
  finalidade?: string;
}) {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) if (v !== undefined) f.set(k, v);
  return f;
}

const valido = () => ({ arquivo: pdf(), entidade_tipo: 'contas_pagar', entidade_id: ENTIDADE });

Deno.test('upload-anexo: 405 fora de POST', async () => {
  const { handler } = cenario();
  assertEquals((await invoke(handler, { method: 'GET' })).status, 405);
});

Deno.test('upload-anexo: anônimo não chega ao Zod nem ao banco', async () => {
  const { handler, banco } = cenario({ autenticado: false });
  assertEquals((await invoke(handler, { rawBody: form(valido()) })).status, 401);
  assertEquals(banco.chamadas.length, 0);
});

Deno.test('upload-anexo: corpo que não é multipart vira 422 (antes 500)', async () => {
  const { handler } = cenario();
  const r = await invoke(handler, { body: { arquivo: 'x' } });
  assertEquals(r.status, 422);
  assertEquals(r.corpo.code, 'VALIDATION_ERROR');
  assertEquals(r.corpo.reason, 'form_invalido');
});

// E-167: o contrato do multipart passou para Zod mantendo os códigos (em `reason`,
// E-157); entrada inválida é 422 (E-158), 413/415 seguem específicos.
const casos: Array<[string, ReturnType<typeof valido> | Record<string, unknown>, number, string]> =
  [
    ['arquivo ausente', { ...valido(), arquivo: undefined }, 422, 'arquivo_ausente'],
    ['arquivo como texto', { ...valido(), arquivo: 'nao-e-arquivo' }, 422, 'arquivo_ausente'],
    [
      'entidade_tipo fora da lista',
      { ...valido(), entidade_tipo: 'empresas' },
      422,
      'entidade_invalida',
    ],
    ['entidade_id não UUID', { ...valido(), entidade_id: '123' }, 422, 'entidade_invalida'],
    ['arquivo vazio', { ...valido(), arquivo: pdf('') }, 413, 'arquivo_tamanho'],
    [
      'MIME malformado',
      { ...valido(), arquivo: pdf(undefined, 'pdf sem barra') },
      415,
      'conteudo_invalido',
    ],
  ];

for (const [nome, campos, status, codigo] of casos) {
  Deno.test(`upload-anexo: ${nome} → ${status} ${codigo}`, async () => {
    const { handler, banco } = cenario();
    const r = await invoke(handler, { rawBody: form(campos as Parameters<typeof form>[0]) });
    assertEquals(r.status, status, r.texto);
    assertEquals(r.corpo.reason, codigo);
    assertEquals(banco.chamadas.filter((c) => c.tipo === 'storage').length, 0);
  });
}

Deno.test('upload-anexo: entidade_tipo inválido tem precedência sobre arquivo vazio', async () => {
  const { handler } = cenario();
  const r = await invoke(handler, {
    rawBody: form({ ...valido(), arquivo: pdf(''), entidade_tipo: 'x' }),
  });
  assertEquals([r.status, r.corpo.reason], [422, 'entidade_invalida']);
});

Deno.test('upload-anexo: visualizador não grava (somente leitura)', async () => {
  const { handler, banco } = cenario({ papel: 'visualizador' });
  assertEquals((await invoke(handler, { rawBody: form(valido()) })).status, 403);
  assertEquals(banco.de('financeiro', 'upload').length, 0);
});

Deno.test('upload-anexo: PDF válido grava no storage e registra o anexo', async () => {
  const { handler, banco } = cenario();
  const r = await invoke(handler, { rawBody: form(valido()) });
  assertEquals(r.status, 200, r.texto);
  assertEquals(banco.de('financeiro', 'upload').length, 1);
  const [registro] = banco.tabelas.anexos_financeiros;
  assertEquals(registro.entidade_id, ENTIDADE);
  assertEquals(registro.empresa_id, 'empresa-1');
  assertEquals(registro.mime_type, 'application/pdf');
});

// RB-011: comprovante de pagamento (o banco exige um por pagamento manual).
Deno.test('upload-anexo: sem finalidade grava como documento (sem a coluna nova)', async () => {
  const { handler, banco } = cenario();
  const r = await invoke(handler, { rawBody: form(valido()) });
  assertEquals(r.status, 200, r.texto);
  assertEquals('finalidade' in banco.tabelas.anexos_financeiros[0], false);
});

Deno.test(
  'upload-anexo: comprovante_pagamento de conta a pagar grava com a finalidade',
  async () => {
    const { handler, banco } = cenario();
    const r = await invoke(handler, {
      rawBody: form({ ...valido(), finalidade: 'comprovante_pagamento' }),
    });
    assertEquals(r.status, 200, r.texto);
    assertEquals(banco.tabelas.anexos_financeiros[0].finalidade, 'comprovante_pagamento');
  }
);

Deno.test('upload-anexo: comprovante em conta a receber → 422 finalidade_invalida', async () => {
  const { handler, banco } = cenario();
  const r = await invoke(handler, {
    rawBody: form({
      ...valido(),
      entidade_tipo: 'contas_receber',
      finalidade: 'comprovante_pagamento',
    }),
  });
  assertEquals([r.status, r.corpo.reason], [422, 'finalidade_invalida']);
  assertEquals(banco.de('financeiro', 'upload').length, 0);
});

Deno.test('upload-anexo: finalidade fora da lista → 422 finalidade_invalida', async () => {
  const { handler } = cenario();
  const r = await invoke(handler, { rawBody: form({ ...valido(), finalidade: 'qualquer' }) });
  assertEquals([r.status, r.corpo.reason], [422, 'finalidade_invalida']);
});

Deno.test('upload-anexo: comprovante que não é PDF/imagem → 415', async () => {
  const { handler, banco } = cenario();
  const txt = new File(['só texto'], 'comprovante.txt', { type: 'text/plain' });
  const r = await invoke(handler, {
    rawBody: form({ ...valido(), arquivo: txt, finalidade: 'comprovante_pagamento' }),
  });
  assertEquals([r.status, r.corpo.reason], [415, 'conteudo_invalido']);
  assertEquals(banco.de('financeiro', 'upload').length, 0);
});
