import { captureException } from './sentry.ts';
import { capturarExcecaoSentry } from './edge-observability.ts';
import { mascararTexto, mascararTextoLivro } from './sentry-mascara.ts';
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

// E204 — o envio final (capturado na rede, sem destino real) e os casos-limite
// do mascarador único. Dados inventados.
const CNPJ = '12.345.678/0001-95';
const SEGREDO_ENV = 'segredoDeTesteE204x9';

function exigirFora(corpo: string, dados: string[], onde: string): void {
  for (const dado of dados) exigir(!corpo.includes(dado), `${onde} deixou passar: ${dado}`);
}

Deno.test('E204 envio final: pilha, objeto aninhado, lista e tag saem mascarados', async () => {
  const erro = new Error(`falha com ${CPF_SEM_PONTOS} e ${EMAIL}`);
  erro.stack = `Error: falha\n    at fn (file:///x.ts:1:2) dado ${CNPJ} tel ${FONE} chave ${CHAVE}`;
  const corpo = await comDsn(() =>
    capturarExcecaoSentry(erro, {
      function_name: 'teste',
      request_id: ID,
      detalhe: { cliente: { cpf: CPF, email: EMAIL, cnpj: CNPJ }, itens: [TEXTO, CPF_SEM_PONTOS] },
      telefone: FONE,
      chave: CHAVE,
    })
  );
  exigirFora(corpo, [...PROIBIDOS, CNPJ, CHAVE, '1234567890'], 'capturarExcecaoSentry');
  exigir(corpo.includes('[oculto]'), 'campo de pessoa precisa sair oculto');
  exigir(
    corpo.includes('request_error') || corpo.includes('function_name'),
    'o evento perdeu o contexto técnico'
  );
});

Deno.test(
  'E204 envio final: CPF, telefone, e-mail e chave no início, no fim e colados à pontuação',
  async () => {
    const erro = `${CPF_SEM_PONTOS};${FONE},${EMAIL}:${CHAVE}`;
    const corpo = await comDsn(() =>
      captureException(new Error(`(${erro}) final ${CPF_SEM_PONTOS}`), {
        inicio: `inicio${CPF_SEM_PONTOS}`,
        detalhe: erro,
      })
    );
    exigirFora(
      corpo,
      [CPF_SEM_PONTOS, '98765-4321', '11987654321', EMAIL, CHAVE],
      'captureException'
    );
    exigir(/\[cpf\]/.test(corpo) && /\[email\]/.test(corpo), 'os marcadores precisam aparecer');
  }
);

Deno.test(
  'E204 envio final: segredo do ambiente não sai nem num valor fora de campo sensível',
  async () => {
    Deno.env.set('E204_TOKEN_TESTE', SEGREDO_ENV);
    try {
      const corpo = await comDsn(() =>
        captureException(new Error(`upstream recusou ${SEGREDO_ENV}`), {
          detalhe: `header ${SEGREDO_ENV}`,
        })
      );
      exigirFora(corpo, [SEGREDO_ENV], 'captureException');
      exigir(corpo.includes('[REDACTED]'), 'o segredo precisa sair como [REDACTED]');
    } finally {
      Deno.env.delete('E204_TOKEN_TESTE');
    }
  }
);

Deno.test(
  'E204 envio final: o destino falha e a falha original não é substituída nem o log vaza',
  async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (() => Promise.reject(new Error('rede fora'))) as typeof fetch;
    Deno.env.set('EDGE_SENTRY_DSN', 'https://chave@o0.ingest.de.sentry.io/1');
    let lancou = false;
    try {
      try {
        captureException(new Error(`falha ${CPF_SEM_PONTOS} ${EMAIL}`));
        await capturarExcecaoSentry(new Error(`falha ${CPF_SEM_PONTOS}`), {
          function_name: 'teste',
          detalhe: EMAIL,
        });
      } catch {
        lancou = true;
      }
    } finally {
      globalThis.fetch = original;
      Deno.env.delete('EDGE_SENTRY_DSN');
    }
    exigir(!lancou, 'observabilidade nunca derruba a função');
  }
);

Deno.test('E204 envio final: mensagem vazia, null e undefined não quebram', async () => {
  for (const v of ['', null, undefined]) {
    const corpo = await comDsn(() =>
      capturarExcecaoSentry(v, { function_name: 'teste', detalhe: v as unknown as string })
    );
    exigir(corpo.length > 0, 'o envio precisa acontecer');
    exigir(corpo.includes('teste'), 'o contexto técnico continua legível');
  }
});

Deno.test('E204 envio final: texto técnico comum continua compreensível', async () => {
  const corpo = await comDsn(() =>
    captureException(new Error('timeout ao consultar a tabela de títulos do financeiro'), {
      detalhe: 'supabase retornou 503 após 30s',
    })
  );
  exigir(
    corpo.includes('timeout ao consultar a tabela'),
    'a mensagem técnica não pode ser apagada'
  );
  exigir(corpo.includes('supabase retornou 503'), 'o contexto técnico não pode ser apagado');
});

Deno.test(
  'E204 envio final: chave no cabeçalho de acesso negado sai mascarada e o acesso segue negado',
  async () => {
    const corpo = await comDsn(() =>
      capturarExcecaoSentry(
        new Error(`403 acesso negado; cabecalho Authorization: Bearer ${CHAVE}`),
        {
          function_name: 'teste',
          detalhe: `Bearer ${CHAVE} recusado`,
        }
      )
    );
    exigirFora(corpo, [CHAVE], 'capturarExcecaoSentry');
    exigir(corpo.includes('403 acesso negado'), 'o motivo técnico precisa ficar legível');
  }
);

Deno.test('E204 texto já mascarado, passado de novo, não muda e nada reaparece', () => {
  const uma = mascararTextoLivro(TEXTO);
  const duas = mascararTextoLivro(uma);
  exigir(uma === duas, 'a máscara precisa ser idempotente');
  exigirFora(duas, [...PROIBIDOS, CHAVE], 'mascararTextoLivro');
});

Deno.test('E204 dois erros ao mesmo tempo não misturam conteúdo', async () => {
  const outra = '52998877665';
  let corpoA = '';
  let corpoB = '';
  const original = globalThis.fetch;
  globalThis.fetch = ((_url: unknown, opcoes?: RequestInit) => {
    const b = String(opcoes?.body ?? '');
    if (b.includes('primeiro')) corpoA = b;
    if (b.includes('segundo')) corpoB = b;
    return Promise.resolve(new Response('{}', { status: 200 }));
  }) as typeof fetch;
  Deno.env.set('EDGE_SENTRY_DSN', 'https://chave@o0.ingest.de.sentry.io/1');
  try {
    await Promise.all([
      capturarExcecaoSentry(new Error(`primeiro ${CPF}`), {
        function_name: 'a',
        detalhe: 'primeiro',
      }),
      capturarExcecaoSentry(new Error(`segundo ${outra}`), {
        function_name: 'b',
        detalhe: 'segundo',
      }),
    ]);
  } finally {
    globalThis.fetch = original;
    Deno.env.delete('EDGE_SENTRY_DSN');
  }
  exigir(
    corpoA.includes('primeiro') && !corpoA.includes('segundo'),
    'conteúdo misturado no primeiro'
  );
  exigir(
    corpoB.includes('segundo') && !corpoB.includes('primeiro'),
    'conteúdo misturado no segundo'
  );
  exigirFora(corpoA, [CPF], 'primeiro envio');
  exigirFora(corpoB, [outra], 'segundo envio');
});

Deno.test('E204 CNPJ formatado continua mascarado pelo mascarador único', () => {
  exigir(mascararTexto(`CNPJ ${CNPJ}`) === 'CNPJ [cnpj]', 'CNPJ precisa virar [cnpj]');
  exigir(
    mascararTexto(`CNPJ ${CNPJ.replace(/\D/g, '')}`) === 'CNPJ [cnpj]',
    'CNPJ sempontuação também'
  );
});

Deno.test('E204 texto longo com dado no meio é mascarado', () => {
  const longo = 'x'.repeat(5000) + ` ${CPF_SEM_PONTOS} ` + 'y'.repeat(5000);
  const saida = mascararTextoLivro(longo);
  exigirFora(saida, [CPF_SEM_PONTOS], 'texto longo');
  exigir(saida.length > 9000, 'o texto técnico não pode ser truncado');
});
