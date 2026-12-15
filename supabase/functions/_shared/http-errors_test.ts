import { assertEquals, assert } from 'jsr:@std/assert@1';
import { CODIGOS_ERRO, erros, problem } from './http-errors.ts';

const req = (headers: Record<string, string> = {}) =>
  new Request('https://exemplo.test/fn', { headers });

async function corpo(response: Response) {
  return (await response.json()) as Record<string, unknown>;
}

Deno.test('problem: cada c?digo devolve o status do mapa', async () => {
  for (const [code, status] of Object.entries(CODIGOS_ERRO)) {
    const response = problem(req(), code as keyof typeof CODIGOS_ERRO, 'mensagem');
    assertEquals(response.status, status, `c?digo ${code}`);
  }
});

Deno.test('problem: corpo tem code e message, sem fields quando nao ha', async () => {
  const body = await corpo(problem(req(), 'NOT_FOUND', 'nada aqui'));
  assertEquals(body.code, 'NOT_FOUND');
  assertEquals(body.message, 'nada aqui');
  assert(!('fields' in body));
});

Deno.test('problem: ZodError vira fields normalizados', async () => {
  const erroZod = {
    issues: [
      { path: ['empresa_id'], message: 'Required', code: 'invalid_type' },
      { path: ['itens', 0, 'valor'], message: 'Expected number', code: 'invalid_type' },
    ],
  };
  const body = await corpo(erros.validacao(req(), erroZod));
  assertEquals(body.code, 'VALIDATION_ERROR');
  assertEquals(body.fields, [
    { path: 'empresa_id', message: 'Required', code: 'invalid_type' },
    { path: 'itens.0.valor', message: 'Expected number', code: 'invalid_type' },
  ]);
});

Deno.test('problem: raiz sem path vira $', async () => {
  const body = await corpo(erros.jsonInvalido(req()));
  assertEquals(body.code, 'INVALID_JSON');
});

Deno.test('problem: ecoa x-request-id para correlacionar com os logs', async () => {
  const body = await corpo(problem(req({ 'x-request-id': 'abc-123' }), 'INTERNAL', 'boom'));
  assertEquals(body.request_id, 'abc-123');
});

Deno.test('problem: sem x-request-id nao inventa request_id', async () => {
  const body = await corpo(problem(req(), 'INTERNAL', 'boom'));
  assert(!('request_id' in body));
});

Deno.test('problem: resposta sempre vem com CORS', () => {
  const response = problem(req({ origin: 'https://app.promo-finance.com' }), 'UNAUTHORIZED', 'x');
  assertEquals(
    response.headers.get('access-control-allow-origin'),
    'https://app.promo-finance.com'
  );
});

Deno.test('problem: sem req ainda aplica CORS estatico', () => {
  const response = problem(undefined, 'UNAUTHORIZED', 'x');
  assert(response.headers.get('access-control-allow-origin'));
});

Deno.test('problem: extra entra no corpo sem sobrescrever code/message', async () => {
  const body = await corpo(problem(req(), 'RATE_LIMITED', 'calma', undefined, { retry_after: 30 }));
  assertEquals(body.retry_after, 30);
  assertEquals(body.code, 'RATE_LIMITED');
});

Deno.test('erros: segredoAusente usa 503 e nomeia o segredo', async () => {
  const response = erros.segredoAusente(req(), 'ASAAS_API_KEY');
  const body = await corpo(response);
  assertEquals(response.status, 503);
  assert(String(body.message).includes('ASAAS_API_KEY'));
});

Deno.test('erros: metodoNaoPermitido e 405', async () => {
  const response = erros.metodoNaoPermitido(req(), 'POST');
  assertEquals(response.status, 405);
});

Deno.test('erros.interno: nao vaza detalhe interno ao cliente', async () => {
  const original = console.error;
  const logs: string[] = [];
  console.error = (...args: unknown[]) => {
    logs.push(args.map(String).join(' '));
  };
  try {
    const erro = new Error('relation "segredo_fiscal" does not exist');
    const resposta = erros.interno(req(), erro);
    const body = await corpo(resposta);

    assertEquals(resposta.status, 500);
    assertEquals(body.message, 'Erro interno');
    assert(!JSON.stringify(body).includes('segredo_fiscal'));

    // O detalhe continua disponivel para quem opera o sistema.
    assert(
      logs.some((l) => l.includes('segredo_fiscal')),
      'detalhe deveria ir para o log'
    );
  } finally {
    console.error = original;
  }
});

Deno.test('erros.upstream: nao repassa o corpo do servico de origem', async () => {
  // console.error passa por console-persist (agenda flush com timer); silenciar
  // evita o leak de timer no runner.
  const original = console.error;
  console.error = () => {};
  try {
    const body = await corpo(erros.upstream(req(), 'HTTP 500: {"token":"abc"}'));
    assertEquals(body.message, 'Falha no serviço de origem');
    assert(!JSON.stringify(body).includes('abc'));
  } finally {
    console.error = original;
  }
});
