import { assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import { createHandler, hashChave, type Dependencias } from './index.ts';

const respostaValida = {
    contrato_versao: '1.4',
    fonte: 'finance',
    gerado_em: '2026-12-29T09:00:00-03:00',
    sinal_de_vida: '2026-12-29T09:00:00-03:00',
    data_de_estreia: '2027-01-05',
    itens: [],
    cadastros: {
      empresas: [{ chave: '65e722b9-0000-4000-8000-000000000000', nome: 'Brasil Marcas', ativo: true }],
    },
};

function depsDeTeste(erro: { message?: string; code?: string } | null = null) {
  const chamadas: { fn: string; params: Record<string, unknown> }[] = [];
  const deps: Dependencias = {
    clientDeServico: () => ({
      rpc: async (fn, params) => {
        chamadas.push({ fn, params });
        return { data: erro ? null : respostaValida, error: erro };
      },
    }),
  };
  return { deps, chamadas };
}

const CABECALHO = 'X-Indicadores-Chave';

Deno.test('sem chave responde 401 e nao chama o banco', async () => {
  const { deps, chamadas } = depsDeTeste();
  const resposta = await createHandler(deps)(new Request('https://x/indicadores-360'));
  assertEquals(resposta.status, 401);
  assertEquals((await resposta.json()).error, 'credencial_ausente');
  assertEquals(chamadas.length, 0);
});

Deno.test('chave invalida no banco responde 401 credencial_recusada', async () => {
  const { deps } = depsDeTeste({ message: 'chave_invalida', code: 'P0001' });
  const resposta = await createHandler(deps)(
    new Request('https://x/indicadores-360', { headers: { [CABECALHO]: 'pfv2_errada' } })
  );
  assertEquals(resposta.status, 401);
  assertEquals((await resposta.json()).error, 'credencial_recusada');
});

Deno.test('metodo diferente de GET responde 405', async () => {
  const { deps } = depsDeTeste();
  const resposta = await createHandler(deps)(
    new Request('https://x/indicadores-360', { method: 'POST', headers: { [CABECALHO]: 'pfv2_x' } })
  );
  assertEquals(resposta.status, 405);
});

Deno.test('chave valida devolve o payload e envia o SHA-256 ao banco', async () => {
  const { deps, chamadas } = depsDeTeste();
  const resposta = await createHandler(deps)(
    new Request('https://x/indicadores-360', { headers: { [CABECALHO]: 'pfv2_de_teste' } })
  );
  assertEquals(resposta.status, 200);
  assertEquals(resposta.headers.get('Cache-Control'), 'no-store');
  const corpo = await resposta.json();
  assertEquals(corpo.fonte, 'finance');
  assertEquals(corpo.cadastros.empresas.length, 1);
  assertEquals(chamadas[0].fn, 'indicadores_360_finance');
  assertEquals(chamadas[0].params.p_chave_hash, await hashChave('pfv2_de_teste'));
});

Deno.test('erro desconhecido do banco responde 500 sem vazar detalhe', async () => {
  const { deps } = depsDeTeste({ message: 'relation does not exist' });
  const resposta = await createHandler(deps)(
    new Request('https://x/indicadores-360', { headers: { [CABECALHO]: 'pfv2_x' } })
  );
  assertEquals(resposta.status, 500);
  const corpo = await resposta.json();
  assertEquals(corpo.error, 'erro_interno');
  assertEquals(JSON.stringify(corpo).includes('relation'), false);
});

Deno.test('hashChave e SHA-256 estavel em hexadecimal', async () => {
  const h = await hashChave('pfv2_abc');
  assertEquals(h.length, 64);
  assertEquals(h, await hashChave('pfv2_abc'));
  assertEquals(/^[0-9a-f]+$/.test(h), true);
});
