/**
 * Contrato dos três webhooks HMAC do kit (`eventos-inbox`, `tarefas-inbox`,
 * `tarefas-api`): payload inválido tem de sair SEMPRE no envelope único de erro
 * do projeto — `{ code, message, fields[] }` com 422 — e não no `{ erro: 'x' }`
 * solto, que não dizia qual campo caiu.
 *
 * Cada endpoint é exercitado com as três formas de payload inválido que o
 * emissor erra na prática: campo ausente, tipo incorreto e valor vazio.
 *
 * Requisição assinada de verdade, banco e caixa de entrada de mentira.
 */
import { assert, assertEquals } from 'jsr:@std/assert@1';
import { cabecalhosAssinados } from './assinatura.ts';
import { criarHandlerRecebedor, type CaixaDeEntrada } from './eventos.ts';
import { criarHandlerInbox } from './inbox.ts';
import { criarHandlerApi } from './api.ts';
import { VALIDATION_ERROR_CODE } from '../contract-response.ts';
import type { BancoTarefas } from './banco.ts';
import { lerModoEnvelope } from './envelope.ts';

const SEGREDO = 'segredo-de-teste-sem-valor-em-producao';
const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const EV = '33333333-3333-4333-8333-333333333333';

const ENVELOPE_OK = {
  evento_id: EV,
  tipo: 'pagamento.solicitado',
  versao: 1,
  origem: 'promo_supply',
  ocorrido_em: '2026-12-25T12:00:00Z',
  ids: { supply_pedido_compra_id: UUID_A },
  dados: { valor: 10 },
};

const bancoFalso: BancoTarefas = {
  processarEvento: () => Promise.resolve({ repetido: false, criadas: [], concluidas: [] }),
  listar: () => Promise.resolve({ tarefas: [] }),
  atualizar: () => Promise.resolve({ ok: true, versao: 2 }),
};

const caixaFalsa: CaixaDeEntrada = { receber: () => Promise.resolve(true) };

type Handler = (req: Request) => Promise<Response>;

async function postar(handler: Handler, corpo: unknown, cru?: string) {
  const texto = cru ?? JSON.stringify(corpo);
  const res = await handler(
    new Request('http://local/webhook', {
      method: 'POST',
      headers: await cabecalhosAssinados(SEGREDO, texto),
      body: texto,
    }),
  );
  return { status: res.status, corpo: await res.json() as Record<string, unknown> };
}

/** O que todo corpo de recusa por contrato tem de ter, em qualquer endpoint. */
function exigirEnvelopeUnico(
  r: { status: number; corpo: Record<string, unknown> },
  erroEsperado: string,
  caminhoEsperado: string,
  rotulo: string,
) {
  assertEquals(r.status, 422, `${rotulo}: status`);
  assertEquals(r.corpo.code, VALIDATION_ERROR_CODE, `${rotulo}: code`);
  assertEquals(r.corpo.message, erroEsperado, `${rotulo}: message`);
  // `erro` fica no corpo por compatibilidade: Champions, Gifts, Design e Estoki leem esse campo.
  assertEquals(r.corpo.erro, erroEsperado, `${rotulo}: erro (compatibilidade)`);
  const fields = r.corpo.fields as Array<Record<string, unknown>>;
  assert(Array.isArray(fields) && fields.length > 0, `${rotulo}: fields vazio`);
  for (const f of fields) {
    assertEquals(typeof f.path, 'string', `${rotulo}: fields[].path`);
    assertEquals(typeof f.message, 'string', `${rotulo}: fields[].message`);
    assertEquals(typeof f.code, 'string', `${rotulo}: fields[].code`);
  }
  assert(
    fields.some((f) => f.path === caminhoEsperado),
    `${rotulo}: nenhum field aponta ${caminhoEsperado} (veio ${fields.map((f) => f.path).join(', ')})`,
  );
}

// -----------------------------------------------------------------------------
// eventos-inbox e tarefas-inbox: os dois leem o mesmo envelope
// -----------------------------------------------------------------------------
const RECEBEDORES: Array<[string, Handler]> = [
  ['eventos-inbox', criarHandlerRecebedor({ segredos: [SEGREDO], caixa: caixaFalsa, logErro: () => {} })],
  ['tarefas-inbox', criarHandlerInbox({ segredos: [SEGREDO], banco: bancoFalso, logErro: () => {} })],
];

const CASOS_ENVELOPE: Array<[string, Record<string, unknown>, string, string]> = [
  // [caso, corpo, erro esperado, campo que fields tem de apontar]
  ['campo ausente (evento_id)', { ...ENVELOPE_OK, evento_id: undefined }, 'evento_id_invalido', 'evento_id'],
  ['campo ausente (tipo)', { ...ENVELOPE_OK, tipo: undefined }, 'tipo_invalido', 'tipo'],
  ['tipo incorreto (tipo numerico)', { ...ENVELOPE_OK, tipo: 123 }, 'tipo_invalido', 'tipo'],
  ['tipo incorreto (evento_id numerico)', { ...ENVELOPE_OK, evento_id: 7 }, 'evento_id_invalido', 'evento_id'],
  ['valor vazio (tipo "")', { ...ENVELOPE_OK, tipo: '' }, 'tipo_invalido', 'tipo'],
  ['valor vazio (evento_id "")', { ...ENVELOPE_OK, evento_id: '' }, 'evento_id_invalido', 'evento_id'],
  ['tipo incorreto (ids com chave fora do padrao)', { ...ENVELOPE_OK, ids: { pedido: UUID_B } }, 'ids_invalidos', 'ids'],
  ['tipo incorreto (ocorrido_em nao e data)', { ...ENVELOPE_OK, ocorrido_em: 'ontem' }, 'ocorrido_em_invalido', 'ocorrido_em'],
];

for (const [nome, handler] of RECEBEDORES) {
  Deno.test(`${nome}: payload invalido sai no envelope unico { code, message, fields[] } com 422`, async () => {
    for (const [caso, corpo, erro, caminho] of CASOS_ENVELOPE) {
      exigirEnvelopeUnico(await postar(handler, corpo), erro, caminho, `${nome} / ${caso}`);
    }
  });

  Deno.test(`${nome}: payload valido continua 200 (a recusa nao vazou para o caminho feliz)`, async () => {
    const r = await postar(handler, ENVELOPE_OK);
    assertEquals(r.status, 200, JSON.stringify(r.corpo));
  });

  Deno.test(`${nome}: corpo que nem e JSON sai no mesmo formato (422/INVALID_JSON, como CODIGOS_ERRO)`, async () => {
    const r = await postar(handler, null, '{nao-e-json');
    assertEquals(r.status, 422);
    assertEquals(r.corpo.code, 'INVALID_JSON');
    assertEquals(r.corpo.erro, 'json_invalido');
    const fields = r.corpo.fields as Array<Record<string, unknown>>;
    assert(Array.isArray(fields) && fields.length > 0, 'fields vazio');
  });
}

// -----------------------------------------------------------------------------
// tarefas-api
// -----------------------------------------------------------------------------
const api = criarHandlerApi({ segredos: [SEGREDO], banco: bancoFalso, logErro: () => {} });

const CASOS_API: Array<[string, Record<string, unknown>, string, string]> = [
  ['campo ausente (patch)', { acao: 'atualizar', tarefa_id: UUID_A, autor_id: UUID_B, versao: 1 }, 'patch_invalido', 'patch'],
  ['campo ausente (responsavel_id)', { acao: 'listar' }, 'responsavel_id_invalido', 'responsavel_id'],
  ['campo ausente (autor_id)', { acao: 'atualizar', tarefa_id: UUID_A, versao: 1, patch: {} }, 'autor_id_invalido', 'autor_id'],
  ['tipo incorreto (versao em texto)', { acao: 'atualizar', tarefa_id: UUID_A, autor_id: UUID_B, versao: '1', patch: {} }, 'versao_invalida', 'versao'],
  ['tipo incorreto (patch em lista)', { acao: 'atualizar', tarefa_id: UUID_A, autor_id: UUID_B, versao: 1, patch: [] }, 'patch_invalido', 'patch'],
  ['tipo incorreto (responsavel_id numerico)', { acao: 'listar', responsavel_id: 7 }, 'responsavel_id_invalido', 'responsavel_id'],
  ['valor vazio (responsavel_id "")', { acao: 'listar', responsavel_id: '' }, 'responsavel_id_invalido', 'responsavel_id'],
  ['valor vazio (tarefa_id "")', { acao: 'atualizar', tarefa_id: '', autor_id: UUID_B, versao: 1, patch: {} }, 'tarefa_id_invalido', 'tarefa_id'],
  ['valor vazio (acao "")', { acao: '' }, 'acao_desconhecida', 'acao'],
];

Deno.test('tarefas-api: payload invalido sai no envelope unico { code, message, fields[] } com 422', async () => {
  for (const [caso, corpo, erro, caminho] of CASOS_API) {
    exigirEnvelopeUnico(await postar(api, corpo), erro, caminho, `tarefas-api / ${caso}`);
  }
});

Deno.test('tarefas-api: payload valido continua 200', async () => {
  const r = await postar(api, { acao: 'listar', responsavel_id: UUID_A });
  assertEquals(r.status, 200, JSON.stringify(r.corpo));
});

// -----------------------------------------------------------------------------
// Versionamento do envelope: v1 segue aceito enquanto o v2 é exigido
// -----------------------------------------------------------------------------
const SEM_CORRELACAO = { ...ENVELOPE_OK };
const COM_CORRELACAO = { ...ENVELOPE_OK, correlacao_id: UUID_B };

Deno.test('v1/v2: o v1 (padrao) aceita o corpo sem correlacao — compatibilidade retroativa', async () => {
  assertEquals(lerModoEnvelope(undefined), 'v1');
  const v1 = criarHandlerRecebedor({ segredos: [SEGREDO], caixa: caixaFalsa, modoEnvelope: 'v1', logErro: () => {} });
  assertEquals((await postar(v1, SEM_CORRELACAO)).status, 200);
});

Deno.test('v1/v2: o v2 recusa o que o v1 tolerava, e a recusa sai no envelope unico', async () => {
  const v2 = criarHandlerRecebedor({ segredos: [SEGREDO], caixa: caixaFalsa, modoEnvelope: 'v2', logErro: () => {} });
  exigirEnvelopeUnico(await postar(v2, SEM_CORRELACAO), 'correlacao_ausente', 'correlacao_id', 'v2 / sem correlacao');
  // e o mesmo corpo, agora completo, passa no v2
  assertEquals((await postar(v2, COM_CORRELACAO)).status, 200);
});

Deno.test('v1/v2: cada recusa do v2 aponta o campo que faltou', async () => {
  const v2 = criarHandlerRecebedor({ segredos: [SEGREDO], caixa: caixaFalsa, modoEnvelope: 'v2', logErro: () => {} });
  const casos: Array<[string, Record<string, unknown>, string, string]> = [
    ['sem versao', { ...COM_CORRELACAO, versao: undefined }, 'contrato_versao_ausente', 'versao'],
    ['sem ocorrido_em', { ...COM_CORRELACAO, ocorrido_em: undefined }, 'ocorrido_em_ausente', 'ocorrido_em'],
    ['sem ids de negocio', { ...COM_CORRELACAO, ids: {} }, 'ids_ausentes', 'ids'],
  ];
  for (const [caso, corpo, erro, caminho] of casos) {
    exigirEnvelopeUnico(await postar(v2, corpo), erro, caminho, `v2 / ${caso}`);
  }
});

// -----------------------------------------------------------------------------
// tarefas-api: recusa de REGRA do quadro (A-04/A-05/A-06) no mesmo envelope
// -----------------------------------------------------------------------------
function apiQueRecusa(erro: string, campoRecusado?: string) {
  const banco: BancoTarefas = {
    ...bancoFalso,
    atualizar: () =>
      Promise.resolve({ ok: false, erro: erro as never, campo: campoRecusado, versao: 3 }),
  };
  return criarHandlerApi({ segredos: [SEGREDO], banco, logErro: () => {} });
}

const ATUALIZAR_OK = { acao: 'atualizar', tarefa_id: UUID_A, autor_id: UUID_B, versao: 3, patch: { status: 'doing' } };

Deno.test('tarefas-api: as 10 recusas de regra do quadro saem no envelope unico', async () => {
  const recusas422 = [
    'campo_nao_permitido',
    'campo_travado',
    'conclusao_por_evento',
    'checklist_obrigatorio',
    'coluna_cheia',
    'limite_por_pessoa',
    'coluna_incoerente',
    'motivo_cancelamento_obrigatorio',
    'motivo_cancelamento_invalido',
    'resultado_obrigatorio',
  ];
  for (const erro of recusas422) {
    const r = await postar(apiQueRecusa(erro, 'status'), ATUALIZAR_OK);
    exigirEnvelopeUnico(r, erro, 'status', `tarefas-api / ${erro}`);
    // o corpo antigo continua inteiro, para quem ja lia `ok`/`versao`
    assertEquals(r.corpo.ok, false, `${erro}: ok`);
    assertEquals(r.corpo.versao, 3, `${erro}: versao`);
  }
});

Deno.test('tarefas-api: nao_encontrada e versao_desatualizada mantem 404/409 com o code canonico', async () => {
  const naoAchou = await postar(apiQueRecusa('nao_encontrada'), ATUALIZAR_OK);
  assertEquals(naoAchou.status, 404);
  assertEquals(naoAchou.corpo.code, 'NOT_FOUND');
  assertEquals(naoAchou.corpo.erro, 'nao_encontrada');

  const conflito = await postar(apiQueRecusa('versao_desatualizada'), ATUALIZAR_OK);
  assertEquals(conflito.status, 409);
  assertEquals(conflito.corpo.code, 'CONFLICT');
  assertEquals(conflito.corpo.erro, 'versao_desatualizada');
});

Deno.test('tarefas-api: motivo que o mapa nao conhece cai em 422, nao em 400', async () => {
  const r = await postar(apiQueRecusa('motivo_que_ninguem_mapeou', 'prazo'), ATUALIZAR_OK);
  exigirEnvelopeUnico(r, 'motivo_que_ninguem_mapeou', 'prazo', 'tarefas-api / motivo desconhecido');
});

Deno.test('tarefas-api: atualizacao aceita continua 200 com o corpo de sempre', async () => {
  const r = await postar(api, ATUALIZAR_OK);
  assertEquals(r.status, 200);
  assertEquals(r.corpo.ok, true);
});
