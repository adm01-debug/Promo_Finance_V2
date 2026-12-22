import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { fakeEnv, fakeSupabase, invoke } from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

interface Opts {
  autorizado?: boolean;
  anomalias?: Array<Record<string, unknown>>;
}

function cenario(opts: Opts = {}) {
  const banco = fakeSupabase({
    tabelas: {
      anomalias_detectadas: opts.anomalias ?? [],
      user_roles: [{ user_id: 'user-admin', role: 'admin' }],
      profiles: [{ id: 'user-admin', email: 'admin@promo.test' }],
    },
  });
  // So o Resend conta como envio; console-persist tambem chama fetch
  // (edge_function_logs) de forma assincrona e nao e e-mail.
  const envios: Array<{ url: string; body: Record<string, unknown> }> = [];
  const originalFetch = globalThis.fetch;
  // `getAppBaseUrl` lê Deno.env direto, não o `env` injetado.
  const anteriorAppUrl = Deno.env.get('APP_BASE_URL');
  Deno.env.set('APP_BASE_URL', 'https://app.promo.test');
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    const u = String(url);
    if (u.includes('/emails')) {
      envios.push({ url: u, body: JSON.parse(String(init?.body ?? '{}')) });
    }
    return Promise.resolve(new Response(JSON.stringify({ id: 're-1' }), { status: 200 }));
  }) as typeof fetch;

  const handler = createHandler({
    supabase: () => banco.client,
    env: fakeEnv({
      SUPABASE_URL: 'https://projeto.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role',
      RESEND_API_KEY: 're-chave',
      RESEND_FROM: 'Anomalias <no-reply@promo.test>',
      APP_BASE_URL: 'https://app.promo.test',
    }).get,
    autorizar: async () =>
      opts.autorizado === false
        ? {
            ok: false as const,
            resposta: new Response(JSON.stringify({ code: 'UNAUTHORIZED' }), { status: 401 }),
          }
        : {
            ok: true as const,
            dados: { supabase: banco.client, origem: 'usuario' as const, userId: 'user-admin' },
          },
  });
  return {
    handler,
    banco,
    envios,
    restaurar: () => {
      globalThis.fetch = originalFetch;
      if (anteriorAppUrl === undefined) Deno.env.delete('APP_BASE_URL');
      else Deno.env.set('APP_BASE_URL', anteriorAppUrl);
    },
  };
}

// Este arquivo troca `globalThis.fetch` global: sem isolamento o valor vaza
// para testes de outros arquivos que rodam em paralelo.
const soUm = { sanitizeOps: false, sanitizeResources: false };

Deno.test({
  name: 'relatorio-diario-anomalias: chamador sem prova de origem e 401 e nao envia',
  fn: async () => {
    const { handler, envios, restaurar } = cenario({ autorizado: false });
    try {
      const r = await invoke(handler, { body: {} });
      assertEquals(r.status, 401);
      assertEquals(envios, []);
    } finally {
      restaurar();
    }
  },
  ...soUm,
});

Deno.test({
  name: 'relatorio-diario-anomalias: corpo nao escolhe destinatario (SEG-25)',
  fn: async () => {
    const { handler, envios, restaurar } = cenario();
    try {
      const r = await invoke(handler, {
        body: { destinatarios: ['atacante@fora.test'], horas: 24 },
      });
      assertEquals(r.status, 200);
      assertEquals(r.corpo.envioStatus, 'enviado');
      assertEquals(r.corpo.destinatarios, 1);

      assertEquals(envios.length, 1);
      assertEquals(envios[0].url, 'https://api.resend.com/emails');
      assertEquals(envios[0].body.to, ['admin@promo.test']);
    } finally {
      restaurar();
    }
  },
  ...soUm,
});
