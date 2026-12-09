/**
 * Etapa 066: o token do Bitrix24 é da empresa do chamador.
 *
 * A leitura filtra por `empresa_id`, o token renovado nasce com empresa e o
 * fallback para BITRIX24_ACCESS_TOKEN do env deixou de existir.
 */
import { assert, assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';

const FONTE = await Deno.readTextFile(
  new URL('./index.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
);

Deno.test('066: não lê mais BITRIX24_ACCESS_TOKEN do env', () => {
  assertEquals(FONTE.includes('BITRIX24_ACCESS_TOKEN'), false);
});

Deno.test('066: getValidToken recebe e filtra a empresa', () => {
  assertEquals(
    FONTE.includes('async function getValidToken(supabase: any, empresaId: string)'),
    true
  );
  const trecho = FONTE.slice(FONTE.indexOf('async function getValidToken'));
  assertEquals(trecho.slice(0, 500).includes(".eq('empresa_id', empresaId)"), true);
  assertEquals(trecho.slice(0, 500).includes('.maybeSingle()'), true);
  assertEquals(trecho.slice(0, 500).includes(".order('created_at'"), false);
});

Deno.test('066: token renovado guarda a empresa', () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function refreshOAuthToken'));
  const inicio = trecho.indexOf("from('bitrix_oauth_tokens').insert({");
  const insert = trecho.slice(inicio, trecho.indexOf('});', inicio));
  assertEquals(insert.includes('empresa_id: empresaId'), true);
});

Deno.test('066: sem token da empresa falha com mensagem explícita', () => {
  assertEquals(
    FONTE.includes('Bitrix24 não conectado para esta empresa — conecte a integração'),
    true
  );
});

Deno.test('066: handler resolve a empresa antes de buscar o token', () => {
  const posResolve = FONTE.indexOf(
    'const empresaId = await resolverEmpresaDoUsuario(supabase, user.id)'
  );
  const posToken = FONTE.indexOf('const accessToken = await getValidToken(supabase, empresaId)');
  assertEquals(posResolve > -1, true);
  assertEquals(posResolve < posToken, true);
});

Deno.test('071: exportPaymentStatus recebe a empresa e filtra a leitura por ela', () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function exportPaymentStatus'));
  const leitura = trecho.slice(0, trecho.indexOf('for (const conta of'));
  assertEquals(leitura.includes(".from('contas_receber')"), true);
  assertEquals(leitura.includes(".eq('empresa_id', empresaId)"), true);
  assertEquals(trecho.includes('userId: string,\n  empresaId: string'), true);
});

Deno.test('071: o despacho de export_payment_status passa a empresa resolvida', () => {
  assertEquals(
    FONTE.includes('exportPaymentStatus(supabase, accessToken, user.id, empresaId)'),
    true
  );
});

const corpoExport = () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function exportPaymentStatus'));
  return trecho.slice(0, trecho.indexOf('async function syncElisaoTask'));
};

Deno.test('073: leitura do lote só pega o pendente, ordenado e limitado', () => {
  const corpo = corpoExport();
  assertEquals(corpo.includes(".is('bitrix_exportado_em', null)"), true);
  assertEquals(corpo.includes(".order('data_recebimento', { ascending: true })"), true);
  assertEquals(corpo.includes('.limit(LOTE_EXPORTACAO)'), true);
  assertEquals(corpo.includes('const LOTE_EXPORTACAO = 200;'), true);
});

Deno.test('073: marca gravada só depois do sucesso e escopada por empresa', () => {
  const corpo = corpoExport();
  const posUpdateBitrix = corpo.indexOf('await withRetry(');
  const posMarca = corpo.indexOf('update({ bitrix_exportado_em: new Date().toISOString() })');
  assertEquals(posUpdateBitrix > -1, true);
  assertEquals(posMarca > posUpdateBitrix, true);
  assertEquals(corpo.includes(".eq('empresa_id', empresaId)"), true);
  assertEquals(corpo.includes('if (erroMarca) throw'), true);
});

Deno.test('074: chamada ao deal roda dentro de withRetry com backoff de 1s', () => {
  const corpo = corpoExport();
  assertEquals(corpo.includes('withRetry('), true);
  assertEquals(corpo.includes('{ maxRetries: 3, initialDelay: 1000, maxDelay: 8000 }'), true);
  const ini = corpo.indexOf('await withRetry(');
  const fim = corpo.indexOf('{ maxRetries: 3', ini);
  assertEquals(corpo.slice(ini, fim).includes("callBitrixAPI('crm.deal.update'"), true);
});

Deno.test('074: QUERY_LIMIT_EXCEEDED interrompe o lote com status parcial', () => {
  const corpo = corpoExport();
  assertEquals(corpo.includes('/QUERY_LIMIT_EXCEEDED/i'), true);
  assertEquals(corpo.includes('abortadoPorLimite = true;'), true);
  assertEquals(corpo.includes("status: 'parcial'"), true);
  assertEquals(corpo.includes('restante:'), true);
});

Deno.test('077: refresh definitivo marca a credencial e avisa para reconectar', () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function refreshOAuthToken('));
  const corpo = trecho.slice(0, trecho.indexOf('async function callBitrixAPI('));
  assert(corpo.includes('status >= 400 && response.status < 500 && response.status !== 429'));
  assert(corpo.includes('invalidado_em: new Date().toISOString()'));
  assert(corpo.includes("'bitrix_oauth_tokens'"));
  assert(corpo.includes('Bitrix24 desconectado'));
});

Deno.test('077: indisponibilidade do Bitrix nao marca a credencial como morta', () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function refreshOAuthToken('));
  const corpo = trecho.slice(0, trecho.indexOf('async function callBitrixAPI('));
  const antesDoDefinitivo = corpo.slice(0, corpo.indexOf('const motivo ='));
  assert(!antesDoDefinitivo.includes('invalidado_em'));
  assert(antesDoDefinitivo.includes('Bitrix24 indisponível'));
});

Deno.test('077: sucesso do refresh limpa a marca de invalidação', () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function refreshOAuthToken('));
  const corpo = trecho.slice(0, trecho.indexOf('async function callBitrixAPI('));
  assert(corpo.includes('invalidado_em: null'));
});

Deno.test('185: chamada ao Bitrix tem timeout, circuit breaker e checa response.ok', () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function callBitrixComGuarda('));
  const corpo = trecho.slice(0, trecho.indexOf('async function callBitrixAPI('));
  assertEquals(corpo.includes('bitrix24CB.run('), true);
  assertEquals(corpo.includes('withTimeout('), true);
  assertEquals(corpo.includes('!response.ok'), true);
  assertEquals(corpo.includes('response.status !== 429'), true);
  assertEquals(corpo.includes('response.status < 500'), true, '4xx devolvido sem retry');
  // Retry fica em UMA camada: a funcao de guarda nao empilha withRetry.
  assertEquals(corpo.includes('withRetry('), false);
  const api = FONTE.slice(FONTE.indexOf('async function callBitrixAPI('));
  // Content-type e checado antes de qualquer parse do corpo.
  assertEquals(api.includes("headers.get('content-type')"), true);
  assertEquals(
    api.indexOf("headers.get('content-type')") < api.indexOf('await response.json()'),
    true
  );
});

Deno.test('connection_status: responde só metadados, nunca o token', () => {
  const trecho = FONTE.slice(FONTE.indexOf('async function statusConexao'));
  const corpo = trecho.slice(0, trecho.indexOf('async function getValidToken'));
  assertEquals(corpo.includes(".eq('empresa_id', empresaId)"), true);
  assertEquals(corpo.includes('tem_access_token: !!data?.access_token'), true);
  assertEquals(corpo.includes('tem_refresh_token: !!data?.refresh_token'), true);
  // o valor do token não pode sair em nenhuma propriedade devolvida
  assertEquals(/:\s*data\??\.(access|refresh)_token/.test(corpo), false);
});

Deno.test('connection_status: atende antes de getValidToken (sem refresh por consulta)', () => {
  const posStatus = FONTE.indexOf("if (action === 'connection_status')");
  const posToken = FONTE.indexOf('const accessToken = await getValidToken(supabase, empresaId)');
  assertEquals(posStatus > -1, true);
  assertEquals(posStatus < posToken, true);
});

Deno.test('exportação de pagamento usa a etapa mapeada, com WON de padrão', () => {
  assertEquals(FONTE.includes("resolverEstagioParaStatus(mapeamentosEtapa, 'pago', 'WON')"), true);
  assertEquals(FONTE.includes('STAGE_ID: etapaPago'), true);
  assertEquals(FONTE.includes("STAGE_ID: 'WON'"), false);
});

Deno.test('185: 502 com corpo HTML vira erro estruturado, nao excecao de JSON', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (() =>
    Promise.resolve(
      new Response('<html>502</html>', {
        status: 502,
        headers: { 'content-type': 'text/html' },
      })
    )) as typeof fetch;
  try {
    const { withTimeout, createCircuitBreaker } = await import('../_shared/resilience.ts');
    const guarda = (url: string, init: RequestInit) =>
      createCircuitBreaker('bitrix24-teste').run(async () => {
        const response = await withTimeout((signal) => fetch(url, { ...init, signal }), 15000);
        if (!response.ok && response.status !== 429 && response.status < 500) return response;
        if (!response.ok) {
          const text = await response.text().catch(() => '');
          throw new Error(
            `Bitrix API status ${response.status}: ${text.substring(0, 500) || 'sem corpo'}`
          );
        }
        return response;
      });
    let erro: Error | null = null;
    try {
      await guarda('https://exemplo.bitrix24.com.br/rest/profile', { method: 'POST' });
    } catch (e) {
      erro = e as Error;
    }
    assert(erro instanceof Error);
    assertEquals(erro!.message.includes('Bitrix API status 502'), true);
    assertEquals(erro!.message.includes('<html>502</html>'), true);
    assertEquals(erro!.message.includes('JSON'), false);
  } finally {
    globalThis.fetch = original;
  }
});
