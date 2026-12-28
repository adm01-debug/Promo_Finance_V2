import { captureException } from './sentry.ts';
import { capturarExcecaoSentry } from './edge-observability.ts';
import { limparEvento, mascararTexto } from './sentry-mascara.ts';

// Dados inventados. Se algum aparecer no que sai, a máscara foi retirada ou furada.
const EMAIL = 'fulano.teste@exemplo.com.br';
const CPF = '529.982.247-25';
const FONE = '(11) 98765-4321';
const IP = '203.0.113.77';
// Token falso, montado em partes para o verificador de segredos não o tomar por um de verdade.
const JWT = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', 'abcdefghij1234567890'].join(
  '.'
);
// Chave PIX aleatória: tem o formato de um identificador.
const CHAVE_PIX = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const ID = '3f2b1c9a-4d5e-4a6b-8c7d-9e0f1a2b3c4d';
const TEXTO = `falhou para ${EMAIL} cpf ${CPF} tel ${FONE} ip ${IP} com ${JWT}`;
const PROIBIDOS = [EMAIL, CPF, '52998224725', FONE, '98765-4321', IP, JWT, 'Fulano de Tal'];

/** Cada jeito de escrever o dado, no meio de uma mensagem de erro. Nenhum pode sair. */
const ESCRITAS: Array<[string, string]> = [
  ['CPF sem pontos', '52998224725'],
  ['CPF com espaços', '529 982 247 25'],
  ['CNPJ', '11.222.333/0001-81'],
  ['CNPJ sem pontos', '11222333000181'],
  ['telefone sem espaços', '11987654321'],
  ['telefone com país', '+55 11 98765-4321'],
  ['telefone com país colado', '5511987654321'],
  ['telefone com zero', '(011) 98765-4321'],
  ['telefone com o 9 separado', '11 9 8765-4321'],
  ['telefone fixo', '(11) 3456-7890'],
  ['telefone sem DDD', '98765-4321'],
  ['chave PIX aleatória', CHAVE_PIX],
  ['chave PIX aleatória em maiúsculas', CHAVE_PIX.toUpperCase()],
  ['valor em reais', 'R$ 1.234,56'],
];

function exigir(condicao: boolean, mensagem: string): void {
  if (!condicao) throw new Error(mensagem);
}

function conferirEnvio(corpo: string): void {
  exigir(corpo.length > 0, 'nada foi enviado');
  for (const dado of PROIBIDOS) exigir(!corpo.includes(dado), `saiu dado de pessoa: ${dado}`);
  exigir(/falhou para \[email\]/i.test(corpo), 'o erro técnico precisa continuar legível');
}

/** Troca o fetch global e devolve o que seria enviado. */
async function capturar(envio: () => unknown): Promise<string> {
  const original = globalThis.fetch;
  let corpo = '';
  globalThis.fetch = ((_url: unknown, opcoes?: RequestInit) => {
    corpo += String(opcoes?.body ?? '');
    return Promise.resolve(new Response('{}', { status: 200 }));
  }) as typeof fetch;
  try {
    await envio();
  } finally {
    globalThis.fetch = original;
  }
  return corpo;
}

async function comDsn(envio: () => unknown): Promise<string> {
  Deno.env.set('EDGE_SENTRY_DSN', 'https://chave@o0.ingest.de.sentry.io/1');
  try {
    return await capturar(envio);
  } finally {
    Deno.env.delete('EDGE_SENTRY_DSN');
  }
}

Deno.test('captureException não deixa dado de pessoa sair', async () => {
  conferirEnvio(
    await comDsn(() =>
      captureException(new Error(TEXTO), { detalhe: TEXTO, nome: 'Fulano de Tal' })
    )
  );
});

Deno.test('capturarExcecaoSentry não deixa dado de pessoa sair', async () => {
  const corpo = await comDsn(() =>
    capturarExcecaoSentry(new Error(TEXTO), {
      function_name: 'teste',
      request_id: ID,
      telefone: FONE,
      detalhe: TEXTO,
    })
  );
  conferirEnvio(corpo);
  exigir(corpo.includes(ID), 'o identificador da requisição precisa ficar');
});

Deno.test('nenhuma escrita de CPF, telefone ou chave PIX sai, nos dois envios', async () => {
  for (const [nome, dado] of ESCRITAS) {
    for (const texto of [
      `PIX recusado para ${dado} pelo banco`,
      `erro:${dado}`,
      `campo_${dado}, fim`,
    ]) {
      const corpos = [
        await comDsn(() => captureException(new Error(texto), { detalhe: texto })),
        await comDsn(() =>
          capturarExcecaoSentry(new Error(texto), { function_name: 'teste', detalhe: texto })
        ),
      ];
      for (const corpo of corpos) {
        exigir(corpo.length > 0, 'nada foi enviado');
        exigir(!corpo.includes(dado), `saiu ${nome}: ${texto}`);
      }
    }
  }
});

Deno.test('campo de pessoa não sai, nem com nome em inglês ou sem `_`', async () => {
  const campos = [
    'cpfCnpj',
    'cpf_cnpj',
    'chave_pix',
    'pixAddressKey',
    'p_chave',
    'clienteNome',
    'mobilePhone',
    'documento',
    'favorecido',
  ];
  for (const campo of campos) {
    const corpo = await comDsn(() =>
      captureException(new Error('falhou'), { [campo]: 'Fulano de Tal' })
    );
    exigir(corpo.includes('falhou') && !corpo.includes('Fulano'), `saiu o campo ${campo}`);
  }
});

Deno.test('o que ajuda a achar o erro continua legível', () => {
  const texto = mascararTexto(
    `conta ${ID} em 2026-12-28T17:30:00Z, HTTP 422, linha 1024, migration 170400`
  );
  exigir(
    texto ===
      `conta [id ${ID.slice(0, 8)}] em 2026-12-28T17:30:00Z, HTTP 422, linha 1024, migration 170400`,
    `mascarou demais: ${texto}`
  );
  const evento = limparEvento({
    tags: { request_id: ID, empresaId: ID, chave_pix: ID },
    user: { id: ID, email: EMAIL },
  });
  exigir(
    JSON.stringify(evento) ===
      JSON.stringify({
        tags: { request_id: ID, empresaId: ID, chave_pix: '[oculto]' },
        user: { id: ID },
      }),
    `identificador perdido: ${JSON.stringify(evento)}`
  );
});
