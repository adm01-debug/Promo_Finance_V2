import { captureException } from './sentry.ts';
import { capturarExcecaoSentry } from './edge-observability.ts';

// Dados inventados. Se algum aparecer no que sai, a máscara foi retirada ou furada.
const EMAIL = 'fulano.teste@exemplo.com.br';
const CPF = '529.982.247-25';
const FONE = '(11) 98765-4321';
const IP = '203.0.113.77';
// Token sintetico no formato de JWT: tres partes separadas por ponto, sem assinatura real.
const JWT = ['eyJhbGciOiJIUzI1NiJ9', 'parteDeCargaSintetica', 'parteDeAssinaturaSintetica'].join(
  '.'
);
const ID = '3f2b1c9a-4d5e-4a6b-8c7d-9e0f1a2b3c4d';
const TEXTO = `falhou para ${EMAIL} cpf ${CPF} tel ${FONE} ip ${IP} com ${JWT}`;
const PROIBIDOS = [EMAIL, CPF, '52998224725', FONE, '98765-4321', IP, JWT, 'Fulano de Tal'];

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
