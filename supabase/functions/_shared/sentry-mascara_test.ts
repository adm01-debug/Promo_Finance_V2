import { captureException } from './sentry.ts';
import { capturarExcecaoSentry } from './edge-observability.ts';
import { mascararTexto } from './sentry-mascara.ts';
import { redigir, redigirTexto } from './observability.ts';

// Dados inventados. Se algum aparecer no que sai, a máscara foi retirada ou furada.
const EMAIL = 'fulano.teste@exemplo.com.br';
const CPF = '529.982.247-25';
const CPF_SEM_PONTOS = '52998224725';
const FONE = '(11) 98765-4321';
const IP = '203.0.113.77';
// Token sintetico no formato de JWT: tres partes separadas por ponto, sem assinatura real.
const JWT = ['eyJhbGciOiJIUzI1NiJ9', 'parteDeCargaSintetica', 'parteDeAssinaturaSintetica'].join(
  '.'
);
// Chave de API sintetica no formato sk_live_<id>_<segredo> (Asaas/Vindi).
const CHAVE = ['sk', 'live', '1234567890' + '1234567890' + '1234567890' + '1234567890'].join('_');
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

// E204 — a máscara não pode depender de o dado ter pontos: CPF cru, telefone
// colado, chave de API e e-mail em formato de erro também saem mascarados.
Deno.test('E204 mascararTexto cobre CPF com e sem pontos, telefone, e-mail e chave', () => {
  const saida = mascararTexto(
    `cpf ${CPF} cpf-cru ${CPF_SEM_PONTOS} cel ${FONE} cel-cru 11987654321 mail ${EMAIL} chave ${CHAVE}`
  );
  for (const dado of [CPF, CPF_SEM_PONTOS, FONE, '11987654321', EMAIL, CHAVE]) {
    exigir(!saida.includes(dado), `mascararTexto deixou passar: ${dado}`);
  }
  exigir(saida.includes('[cpf]'), 'CPF precisa virar marcador');
  exigir(saida.includes('[email]'), 'e-mail precisa virar marcador');
  exigir(saida.includes('[telefone]'), 'telefone precisa virar marcador');
  exigir(/\[chave\]|\[token\]/.test(saida), 'chave de API precisa virar marcador');
});

Deno.test('E204 o erro com CPF sem pontos chega mascarado ao envio do Sentry', async () => {
  const erro = `constraint violada para cpf ${CPF_SEM_PONTOS} tel 11987654321 chave ${CHAVE}`;
  const corpo = await comDsn(() => captureException(new Error(erro), { detalhe: erro }));
  exigir(corpo.length > 0, 'nada foi enviado');
  for (const dado of [CPF_SEM_PONTOS, '11987654321', CHAVE]) {
    exigir(!corpo.includes(dado), `saiu dado de pessoa: ${dado}`);
  }
});

// O logger estruturado e o tee de console são as outras duas portas de saída:
// usam a mesma máscara (sentry-mascara) em vez de regras próprias incompletas,
// senão um CPF cru, telefone ou chave passava legível para edge_function_logs.
Deno.test('E204 o logger estruturado usa a mesma máscara do Sentry', () => {
  const texto = `erro cpf ${CPF_SEM_PONTOS} tel 11987654321 mail ${EMAIL} chave ${CHAVE}`;
  const saida = JSON.stringify(redigirTexto(texto));
  for (const dado of [CPF_SEM_PONTOS, '11987654321', EMAIL, CHAVE]) {
    exigir(!saida.includes(dado), `redigirTexto deixou passar: ${dado}`);
  }
  const objeto = JSON.stringify(redigir({ detalhe: texto, cpf: CPF_SEM_PONTOS }));
  for (const dado of [CPF_SEM_PONTOS, '11987654321', EMAIL, CHAVE]) {
    exigir(!objeto.includes(dado), `redigir deixou passar: ${dado}`);
  }
});
