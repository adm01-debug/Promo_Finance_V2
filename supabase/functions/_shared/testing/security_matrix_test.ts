/**
 * E-166: matriz de segurança dos webhooks públicos (verify_jwt = false).
 *
 * Para cada webhook, com o handler REAL (createHandler, E-160) e os fakes do
 * harness (E-161):
 *  1. credencial inválida → 401 (Asaas: 403, token estático do provedor);
 *  2. segredo não configurado → 503 (fail-closed);
 *  3. replay do mesmo evento → 200 `duplicated` sem efeito duplicado;
 *  4. timestamp fora da janela → 401 (só HMAC; o Asaas não assina);
 *  5. nonce reutilizado → 409 (só HMAC);
 *  6. rate limit estourado → 429;
 *  7. método errado → 405.
 *
 * Funções com segredo fora deste arquivo: n8n-callback, ci-security-gate-log
 * e mcp-query (testes na própria pasta), webhook-retry-worker,
 * validar-token-contador, external-data e scim-server (idem).
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  fakeEnv,
  fakeSupabase,
  invoke,
  rpcsWebhook,
  signHmac,
  type FakeSupabase,
  type Handler,
} from './contract-harness.ts';
import { pastaFixtures } from './contracts.registry.ts';
import { JANELA_TIMESTAMP_MS } from '../webhook-auth.ts';

const SEGREDO = 'segredo-matriz-seguranca';

interface OpcoesAlvo {
  semSegredo?: boolean;
  rateLimitPermitido?: boolean;
}

interface Alvo {
  nome: string;
  hmac: boolean;
  /** Status para credencial presente mas errada. */
  statusCredencialInvalida: number;
  fixture: string;
  montar: (o?: OpcoesAlvo) => Promise<{ handler: Handler; banco: FakeSupabase }>;
  credencial: (corpo: string, ts?: number) => Promise<Record<string, string>>;
  credencialErrada: (corpo: string) => Promise<Record<string, string>>;
}

/** Empresa conectada + destinatário admin, exigidos por `criarAlertaBling`. */
const EMPRESA_BLING_CONECTADA = {
  bling_tokens: [{ empresa_id: 'empresa-anonimizada-0001' }],
  profiles: [
    {
      id: '00000000-0000-4000-8000-000000000001',
      empresa_id: 'empresa-anonimizada-0001',
      role: 'admin',
    },
  ],
};

function alvoHmac(provedor: 'bling' | 'bitrix24' | 'whatsapp', fixture: string): Alvo {
  const nome = `${provedor}-webhook`;
  return {
    nome,
    hmac: true,
    statusCredencialInvalida: 401,
    fixture,
    montar: async (o = {}) => {
      const { createHandler } = await import(`../../${nome}/index.ts`);
      const banco = fakeSupabase({
        tabelas: {
          integration_secrets: o.semSegredo
            ? []
            : [{ chave: `${provedor}_webhook_secret`, valor: SEGREDO }],
          // O bling-webhook grava alerta roteado por empresa (criarAlertaBling):
          // sem empresa conectada e sem destinatário o evento vira retry.
          ...(provedor === 'bling' ? EMPRESA_BLING_CONECTADA : {}),
        },
        unicos: { webhook_nonce: ['source', 'nonce'] },
        rpc: rpcsWebhook({ rateLimitPermitido: o.rateLimitPermitido }),
      });
      return {
        handler: createHandler({ supabase: () => banco.client, env: () => undefined }),
        banco,
      };
    },
    credencial: (corpo, ts) => signHmac(SEGREDO, corpo, provedor, { timestampMs: ts }),
    credencialErrada: (corpo) => signHmac('segredo-errado', corpo, provedor),
  };
}

const ALVOS: Alvo[] = [
  {
    nome: 'asaas-webhook',
    hmac: false,
    statusCredencialInvalida: 403,
    fixture: 'payment_received.json',
    montar: async (o = {}) => {
      const { createHandler } = await import('../../asaas-webhook/index.ts');
      const banco = fakeSupabase({
        tabelas: {
          asaas_payments: [
            { id: 'local-1', asaas_id: 'pay_0000000000000001', status: 'PENDING', valor: 150 },
          ],
        },
        rpc: rpcsWebhook({ rateLimitPermitido: o.rateLimitPermitido }),
      });
      const env = fakeEnv({ ASAAS_WEBHOOK_TOKEN: o.semSegredo ? undefined : SEGREDO });
      return { handler: createHandler({ supabase: () => banco.client, env: env.get }), banco };
    },
    credencial: async () => ({ 'asaas-access-token': SEGREDO }),
    credencialErrada: async () => ({ 'asaas-access-token': 'token-errado-de-mesmo-tamanho' }),
  },
  alvoHmac('bling', 'pedido_situacao_alterada.json'),
  alvoHmac('bitrix24', 'oncrmdealadd.json'),
  alvoHmac('whatsapp', 'message.json'),
];

async function corpoDe(alvo: Alvo): Promise<string> {
  return await Deno.readTextFile(new URL(alvo.fixture, pastaFixtures(alvo.nome)));
}

/** O segredo também não pode vir do ambiente do runner. */
function semSegredoNoAmbiente(): () => void {
  return fakeEnv({
    ASAAS_WEBHOOK_TOKEN: undefined,
    BLING_WEBHOOK_SECRET: undefined,
    BITRIX24_WEBHOOK_SECRET: undefined,
    WHATSAPP_WEBHOOK_SECRET: undefined,
  }).instalar();
}

const postar = async (handler: Handler, corpo: string, headers: Record<string, string>) =>
  await invoke(handler, {
    rawBody: corpo,
    headers: { 'content-type': 'application/json', ...headers },
    origin: null,
  });

const escritas = (banco: FakeSupabase) =>
  banco.chamadas.filter(
    (c) =>
      (c.tipo === 'tabela' && c.operacao !== 'select' && c.alvo !== 'webhook_nonce') ||
      (c.tipo === 'rpc' && c.alvo.startsWith('webhook_'))
  );

for (const alvo of ALVOS) {
  Deno.test(`E-166 ${alvo.nome}: credencial inválida não escreve nada`, async () => {
    const { handler, banco } = await alvo.montar();
    const corpo = await corpoDe(alvo);
    const r = await postar(handler, corpo, await alvo.credencialErrada(corpo));
    assertEquals(r.status, alvo.statusCredencialInvalida, r.texto);
    assertEquals(escritas(banco), []);
    const semCredencial = await postar(handler, corpo, {});
    assert([401, 403].includes(semCredencial.status), semCredencial.texto);
  });

  Deno.test(`E-166 ${alvo.nome}: segredo ausente falha fechado com 503`, async () => {
    const restaurar = semSegredoNoAmbiente();
    try {
      const { handler, banco } = await alvo.montar({ semSegredo: true });
      const corpo = await corpoDe(alvo);
      const r = await postar(handler, corpo, await alvo.credencial(corpo));
      assertEquals(r.status, 503, r.texto);
      assertEquals(escritas(banco), []);
    } finally {
      restaurar();
    }
  });

  Deno.test(`E-166 ${alvo.nome}: replay do mesmo evento é idempotente`, async () => {
    const { handler, banco } = await alvo.montar();
    const corpo = await corpoDe(alvo);
    const primeira = await postar(handler, corpo, await alvo.credencial(corpo));
    assertEquals(primeira.status, 200, primeira.texto);
    assert(!primeira.corpo.duplicated, primeira.texto);
    const efeitosDaPrimeira = escritas(banco).filter((c) => c.tipo === 'tabela').length;

    const segunda = await postar(handler, corpo, await alvo.credencial(corpo));
    assertEquals(segunda.status, 200, segunda.texto);
    assertEquals(segunda.corpo.duplicated, true, segunda.texto);
    assertEquals(
      escritas(banco).filter((c) => c.tipo === 'tabela').length,
      efeitosDaPrimeira,
      'replay repetiu escrita de negócio'
    );
    assertEquals(banco.de('webhook_mark_success').length, 1);
  });

  Deno.test(`E-166 ${alvo.nome}: rate limit estourado devolve 429`, async () => {
    const { handler } = await alvo.montar({ rateLimitPermitido: false });
    const corpo = await corpoDe(alvo);
    const r = await postar(handler, corpo, await alvo.credencial(corpo));
    assertEquals(r.status, 429, r.texto);
    assert(r.headers.get('retry-after'), 'sem Retry-After');
  });

  Deno.test(`E-166 ${alvo.nome}: método diferente de POST devolve 405`, async () => {
    const { handler, banco } = await alvo.montar();
    for (const method of ['GET', 'PUT', 'DELETE']) {
      const r = await invoke(handler, { method, origin: null });
      assertEquals(r.status, 405, `${method}: ${r.texto}`);
    }
    assertEquals(banco.chamadas, []);
  });

  if (alvo.hmac) {
    Deno.test(`E-166 ${alvo.nome}: assinatura com timestamp fora da janela é 401`, async () => {
      const { handler, banco } = await alvo.montar();
      const corpo = await corpoDe(alvo);
      for (const desvio of [-(JANELA_TIMESTAMP_MS + 60_000), JANELA_TIMESTAMP_MS + 60_000]) {
        const r = await postar(handler, corpo, await alvo.credencial(corpo, Date.now() + desvio));
        assertEquals(r.status, 401, r.texto);
      }
      assertEquals(escritas(banco), []);
    });

    Deno.test(`E-166 ${alvo.nome}: nonce reutilizado é 409`, async () => {
      const { handler } = await alvo.montar();
      const corpo = await corpoDe(alvo);
      const headers = await alvo.credencial(corpo);
      assertEquals((await postar(handler, corpo, headers)).status, 200);
      assertEquals((await postar(handler, corpo, headers)).status, 409);
    });
  }
}
