/**
 * Testes de isolamento de tenant — Edge Function `sefaz-manifestar` (SEG-23).
 *
 * A guarda existe (index.ts: vinculo em `user_empresas` antes de assinar com o
 * certificado da empresa). O que faltava era prova de que ela barra a empresa
 * de terceiro: os testes anteriores só exercitavam `executeManifestacao` com a
 * empresa do próprio usuário.
 *
 * Aqui o `handler` é chamado de verdade e as chamadas REST do Supabase são
 * roteadas por URL, então dá para conferir status, corpo e os filtros usados.
 */
import {
  assertEquals,
  assertNotEquals,
  assertStringIncludes,
} from 'https://deno.land/std@0.224.0/assert/mod.ts';

import { handler } from '../index.ts';

const CHAVE = '35260714200166000187550010000012341123456789';

const originalEnvGet = Deno.env.get;

function mockEnv() {
  Deno.env.get = (key: string) => {
    if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
    if (key === 'SUPABASE_ANON_KEY') return 'test-anon-key';
    if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'test-service-key';
    return originalEnvGet(key);
  };
}

interface Cenario {
  nfeEmpresa: string | null;
  vinculo: boolean;
}

function montarFetch(cenario: Cenario) {
  const urls: string[] = [];

  const fetchMock = async (url: string | URL | Request) => {
    const urlStr = url.toString();
    urls.push(urlStr);

    if (urlStr.includes('/auth/v1/user')) {
      return new Response(JSON.stringify({ id: 'user-1', user: { id: 'user-1' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (urlStr.includes('/rest/v1/nfe_recebidas')) {
      const linha = cenario.nfeEmpresa ? [{ empresa_id: cenario.nfeEmpresa }] : [];
      return new Response(JSON.stringify(linha), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (urlStr.includes('/rest/v1/user_empresas')) {
      const linha = cenario.vinculo ? [{ id: 'vinculo-1' }] : [];
      return new Response(JSON.stringify(linha), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
  };

  return { fetchMock, urls };
}

async function comFetch(cenario: Cenario, corpo: (urls: string[]) => Promise<void>): Promise<void> {
  mockEnv();
  const originalFetch = globalThis.fetch;
  const { fetchMock, urls } = montarFetch(cenario);
  globalThis.fetch = fetchMock as typeof globalThis.fetch;
  try {
    await corpo(urls);
  } finally {
    globalThis.fetch = originalFetch;
    Deno.env.get = originalEnvGet;
  }
}

function requisicao() {
  return new Request('http://localhost/sefaz-manifestar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-do-usuario' },
    body: JSON.stringify({ chave_acesso: CHAVE, tipo: '210200' }),
  });
}

Deno.test({
  name: 'sefaz-manifestar: NFe de outra empresa responde 403 sem_permissao_empresa',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetch({ nfeEmpresa: 'emp-2', vinculo: false }, async (urls) => {
      const response = await handler(requisicao());

      assertEquals(response.status, 403);
      const body = await response.json();
      assertEquals(body.error, 'sem_permissao_empresa');

      // A guarda consultou o vínculo do usuário autenticado com a empresa
      // DONA da nota — não com a empresa que o corpo pediu.
      const consultaVinculo = urls.find((u) => u.includes('/rest/v1/user_empresas'));
      assertStringIncludes(String(consultaVinculo), 'user_id=eq.user-1');
      assertStringIncludes(String(consultaVinculo), 'empresa_id=eq.emp-2');
      assertEquals(String(consultaVinculo).includes('empresa_id=eq.emp-1'), false);
    });
  },
});

Deno.test({
  name: 'sefaz-manifestar: chave inexistente responde 404 e não checa vínculo',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetch({ nfeEmpresa: null, vinculo: true }, async (urls) => {
      const response = await handler(requisicao());

      assertEquals(response.status, 404);
      const body = await response.json();
      assertEquals(body.error, 'nfe_nao_encontrada');
      assertEquals(
        urls.some((u) => u.includes('/rest/v1/user_empresas')),
        false
      );
    });
  },
});

Deno.test({
  name: 'sefaz-manifestar: usuário vinculado à empresa dona passa pela guarda',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetch({ nfeEmpresa: 'emp-2', vinculo: true }, async (urls) => {
      const response = await handler(requisicao());

      // Segue o fluxo e falha depois, na busca do certificado (o stub não tem
      // storage). O que importa: não é barrado por falta de vínculo.
      assertNotEquals(response.status, 403);
      const body = await response.json();
      assertNotEquals(body.error, 'sem_permissao_empresa');
      assertEquals(
        urls.some((u) => u.includes('/rest/v1/user_empresas')),
        true
      );
    });
  },
});
