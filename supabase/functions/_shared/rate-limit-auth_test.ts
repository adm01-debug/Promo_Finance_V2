import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { excedeuRateLimitAuth, ipDaRequisicao } from './rate-limit-auth.ts';

const CORS = { 'Access-Control-Allow-Origin': '*' };

function req(headers: Record<string, string> = {}): Request {
  return new Request('https://fn.test/sso-logout', { method: 'POST', headers });
}

function clienteFalso(retorno: { data?: unknown; error?: unknown }) {
  const chamadas: unknown[] = [];
  return {
    chamadas,
    rpc: (nome: string, args: unknown) => {
      chamadas.push({ nome, args });
      const p = Promise.resolve(retorno) as Promise<unknown> & {
        maybeSingle: () => Promise<unknown>;
      };
      p.maybeSingle = () => Promise.resolve(retorno);
      return p;
    },
  };
}

Deno.test('rate-limit-auth: sob o limite segue (null)', async () => {
  const cliente = clienteFalso({ data: { permitido: true, contagem: 3 } });
  const resposta = await excedeuRateLimitAuth(
    cliente,
    req({ 'x-forwarded-for': '1.2.3.4' }),
    CORS,
    {
      endpoint: 'sso-logout',
      limit: 30,
    }
  );
  assertEquals(resposta, null);
  assertEquals(cliente.chamadas.length, 1);
});

Deno.test('rate-limit-auth: acima do limite devolve 429 com Retry-After', async () => {
  const cliente = clienteFalso({ data: { permitido: false, contagem: 31 } });
  const resposta = await excedeuRateLimitAuth(
    cliente,
    req({ 'x-forwarded-for': '1.2.3.4' }),
    CORS,
    {
      endpoint: 'sso-logout',
      limit: 30,
    }
  );
  assertEquals(resposta?.status, 429);
  assertEquals(resposta?.headers.get('Retry-After'), '60');
  assertEquals(resposta?.headers.get('Access-Control-Allow-Origin'), '*');
});

Deno.test('rate-limit-auth: contador indisponivel nega (falha fechada)', async () => {
  const cliente = clienteFalso({ error: { message: 'boom' } });
  const resposta = await excedeuRateLimitAuth(cliente, req(), CORS, {
    endpoint: 'sso-logout',
    limit: 30,
  });
  assertEquals(resposta?.status, 429);
});

Deno.test('rate-limit-auth: IP vem do primeiro x-forwarded-for, com fallback', () => {
  assertEquals(ipDaRequisicao(req({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1' })), '9.9.9.9');
  assertEquals(ipDaRequisicao(req({ 'x-real-ip': '8.8.8.8' })), '8.8.8.8');
  assertEquals(ipDaRequisicao(req()), '0.0.0.0');
});
