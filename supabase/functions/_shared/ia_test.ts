import { assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { IA_CHAT_URL, IA_PADRAO, lerTextoDoPdf } from './ia.ts';

async function comResposta(resposta: Response, acao: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = () => Promise.resolve(resposta);
  try {
    await acao();
  } finally {
    globalThis.fetch = original;
  }
}

Deno.test('IA: endereço do DeepSeek, só o Flash e com o raciocínio desligado', () => {
  assertEquals(IA_CHAT_URL, 'https://api.deepseek.com/chat/completions');
  assertEquals(IA_PADRAO, { model: 'deepseek-flash', thinking: { type: 'disabled' } });
});

Deno.test('lerTextoDoPdf junta o texto das páginas', async () => {
  const resposta = Response.json({ pages: [{ text: 'NF 121' }, { text: 'Total 10,00' }] });
  await comResposta(resposta, async () => {
    assertEquals(await lerTextoDoPdf('k', btoa('%PDF-1.4')), 'NF 121\n\nTotal 10,00');
  });
});

Deno.test('lerTextoDoPdf recusa leitura que falhou ou veio vazia', async () => {
  await comResposta(new Response('erro', { status: 500 }), async () => {
    await assertRejects(() => lerTextoDoPdf('k', btoa('%PDF-1.4')), Error, '500');
  });
  await comResposta(Response.json({ pages: [] }), async () => {
    await assertRejects(() => lerTextoDoPdf('k', btoa('%PDF-1.4')), Error, 'texto legível');
  });
});
