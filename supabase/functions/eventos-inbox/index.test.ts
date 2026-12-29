// A chave própria do Champions entra ao lado da lista comum, sem mexer nela, e só vale para aviso do Champions.
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import type { CaixaDeEntrada } from '../_shared/promo-tarefas/eventos.ts';
import { criarRecebedorComChaveDoChampions } from './chaveDoChampions.ts';

const COMUM = 'chave-da-lista-comum-de-ensaio';
const DO_CHAMPIONS = 'chave-so-do-champions-de-ensaio';

function porta(doChampions: string[], listaComum = [COMUM]) {
  const guardados: string[] = [];
  const vistos = new Set<string>();
  const caixa: CaixaDeEntrada = {
    receber: (e) => {
      const novo = !vistos.has(e.evento_id);
      vistos.add(e.evento_id);
      if (novo) guardados.push(`${e.origem}/${e.tipo}`);
      return Promise.resolve(novo);
    },
  };
  return { atende: criarRecebedorComChaveDoChampions({ caixa }, listaComum, doChampions), guardados };
}

async function envia(atende: (r: Request) => Promise<Response>, chave: string, origem: string, tipo = 'pedido.formalizado', id = '6785b30c-2d74-42b6-921a-190f9df35edc') {
  const corpo = JSON.stringify({ evento_id: id, tipo, versao: 2, origem, ocorrido_em: new Date().toISOString(), ids: { champions_pedido_id: 'P1' }, dados: { numero: 'TESTE-1' } });
  const r = await atende(new Request('http://finance.local/eventos-inbox', { method: 'POST', headers: { 'content-type': 'application/json', ...(await cabecalhosAssinados(chave, corpo)) }, body: corpo }));
  return { status: r.status, corpo: await r.json() };
}

Deno.test('pedido do Champions entra com a chave dele, e o reenvio não duplica', async () => {
  const p = porta([DO_CHAMPIONS]);
  assertEquals(await envia(p.atende, DO_CHAMPIONS, 'promo_champions'), { status: 200, corpo: { ok: true, repetido: false } });
  assertEquals(await envia(p.atende, DO_CHAMPIONS, 'promo_champions'), { status: 200, corpo: { ok: true, repetido: true } });
  assertEquals((await envia(p.atende, DO_CHAMPIONS, 'promo_champions', 'kit.rota.teste', '6785b30c-2d74-42b6-921a-190f9df35ed0')).status, 200);
  assertEquals(p.guardados, ['promo_champions/pedido.formalizado', 'promo_champions/kit.rota.teste']);
});

Deno.test('a chave do Champions não fala em nome de outro sistema', async () => {
  const p = porta([DO_CHAMPIONS]);
  for (const origem of ['supply', 'promo_supply', 'singu', '']) {
    assertEquals((await envia(p.atende, DO_CHAMPIONS, origem, 'compra.emitida')).status, 401, origem);
  }
  assertEquals(p.guardados, []);
});

Deno.test('a lista comum continua valendo igual, com e sem a chave nova', async () => {
  for (const doChampions of [[], [DO_CHAMPIONS]]) {
    const p = porta(doChampions);
    assertEquals((await envia(p.atende, COMUM, 'supply', 'compra.emitida')).status, 200);
    assertEquals(p.guardados, ['supply/compra.emitida']);
  }
});

Deno.test('sem a variável, a chave do Champions é recusada como antes', async () => {
  const p = porta([]);
  assertEquals(await envia(p.atende, DO_CHAMPIONS, 'promo_champions'), { status: 401, corpo: { erro: 'assinatura_invalida' } });
});

Deno.test('chave desconhecida e corpo que não é JSON seguem recusados', async () => {
  const p = porta([DO_CHAMPIONS]);
  assertEquals((await envia(p.atende, 'outra-chave', 'promo_champions')).status, 401);
  const r = await p.atende(new Request('http://finance.local/eventos-inbox', { method: 'POST', headers: await cabecalhosAssinados(DO_CHAMPIONS, 'x'), body: 'x' }));
  assertEquals(r.status, 401);
  assertEquals((await p.atende(new Request('http://finance.local/eventos-inbox'))).status, 405);
  assertEquals(p.guardados, []);
});
