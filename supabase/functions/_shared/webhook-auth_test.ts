import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { authenticateWebhook } from './webhook-auth.ts';
import { corsHeaders } from './cors.ts';

// Nonces ja consumidos por este fake (simula a PK (source, nonce)).
const noncesUsados = new Set<string>();

function fakeSupabaseCom(insertError: { code: string; message: string } | null = null) {
  return {
    from: (tabela: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
      insert: async (row: Record<string, string>) => {
        if (tabela !== 'webhook_nonce') return { error: null };
        if (insertError) return { error: insertError };
        const chave = `${row.source}:${row.nonce}`;
        if (noncesUsados.has(chave)) {
          return { error: { code: '23505', message: 'duplicate key' } };
        }
        noncesUsados.add(chave);
        return { error: null };
      },
    }),
  } as unknown as SupabaseClient;
}

const fakeSupabase = fakeSupabaseCom();

function headersAntiReplay(signature: string, nonce = 'nonce-1'): Record<string, string> {
  return {
    'X-Bling-Signature-256': `sha256=${signature}`,
    'x-webhook-timestamp': String(Date.now()),
    'x-webhook-nonce': nonce,
  };
}

async function hmacHex(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

Deno.test('Bling aceita o header oficial X-Bling-Signature-256', async () => {
  const secret = 'client-secret-teste';
  const rawBody = JSON.stringify({ event: 'created', data: { id: 1 } });
  Deno.env.set('BLING_WEBHOOK_SECRET', secret);
  try {
    const signature = await hmacHex(secret, rawBody);
    const req = new Request('https://local/bling-webhook', {
      method: 'POST',
      headers: headersAntiReplay(signature),
      body: rawBody,
    });
    const result = await authenticateWebhook(fakeSupabase, {
      provider: 'bling',
      req,
      rawBody,
      corsHeaders,
    });
    assertEquals(result, { ok: true, mode: 'hmac' });
  } finally {
    Deno.env.delete('BLING_WEBHOOK_SECRET');
  }
});

Deno.test('Bling rejeita assinatura oficial inválida', async () => {
  Deno.env.set('BLING_WEBHOOK_SECRET', 'client-secret-teste');
  try {
    const rawBody = '{}';
    const result = await authenticateWebhook(fakeSupabase, {
      provider: 'bling',
      req: new Request('https://local/bling-webhook', {
        method: 'POST',
        headers: { 'X-Bling-Signature-256': 'sha256=invalida' },
        body: rawBody,
      }),
      rawBody,
      corsHeaders,
    });
    assertEquals(result.ok, false);
    if (!result.ok) assertEquals(result.response.status, 401);
  } finally {
    Deno.env.delete('BLING_WEBHOOK_SECRET');
  }
});

// ?? E-168: anti-replay temporal ????????????????????????????????????????????

Deno.test('rejeita quando o timestamp esta fora da janela', async () => {
  const secret = 'client-secret-teste';
  const rawBody = '{}';
  Deno.env.set('BLING_WEBHOOK_SECRET', secret);
  try {
    const signature = await hmacHex(secret, rawBody);
    const req = new Request('https://local/bling-webhook', {
      method: 'POST',
      headers: {
        'X-Bling-Signature-256': `sha256=${signature}`,
        'x-webhook-timestamp': String(Date.now() - 10 * 60 * 1000),
        'x-webhook-nonce': 'nonce-velho',
      },
      body: rawBody,
    });
    const result = await authenticateWebhook(fakeSupabase, {
      provider: 'bling',
      req,
      rawBody,
      corsHeaders,
    });
    assertEquals(result.ok, false);
    if (!result.ok) {
      assertEquals(result.reason, 'timestamp_out_of_window');
      assertEquals(result.response.status, 401);
    }
  } finally {
    Deno.env.delete('BLING_WEBHOOK_SECRET');
  }
});

Deno.test('rejeita quando falta o timestamp', async () => {
  const secret = 'client-secret-teste';
  const rawBody = '{}';
  Deno.env.set('BLING_WEBHOOK_SECRET', secret);
  try {
    const signature = await hmacHex(secret, rawBody);
    const req = new Request('https://local/bling-webhook', {
      method: 'POST',
      headers: {
        'X-Bling-Signature-256': `sha256=${signature}`,
        'x-webhook-nonce': 'nonce-sem-ts',
      },
      body: rawBody,
    });
    const result = await authenticateWebhook(fakeSupabase, {
      provider: 'bling',
      req,
      rawBody,
      corsHeaders,
    });
    assertEquals(result.ok, false);
    if (!result.ok) assertEquals(result.reason, 'timestamp_missing');
  } finally {
    Deno.env.delete('BLING_WEBHOOK_SECRET');
  }
});

Deno.test('rejeita replay: mesmo nonce duas vezes devolve 409', async () => {
  const secret = 'client-secret-teste';
  const rawBody = '{}';
  Deno.env.set('BLING_WEBHOOK_SECRET', secret);
  try {
    const signature = await hmacHex(secret, rawBody);
    const nonce = 'nonce-replay';
    const monta = () =>
      new Request('https://local/bling-webhook', {
        method: 'POST',
        headers: headersAntiReplay(signature, nonce),
        body: rawBody,
      });

    const primeira = await authenticateWebhook(fakeSupabase, {
      provider: 'bling',
      req: monta(),
      rawBody,
      corsHeaders,
    });
    assertEquals(primeira, { ok: true, mode: 'hmac' });

    const segunda = await authenticateWebhook(fakeSupabase, {
      provider: 'bling',
      req: monta(),
      rawBody,
      corsHeaders,
    });
    assertEquals(segunda.ok, false);
    if (!segunda.ok) {
      assertEquals(segunda.reason, 'replay');
      assertEquals(segunda.response.status, 409);
    }
  } finally {
    Deno.env.delete('BLING_WEBHOOK_SECRET');
  }
});

Deno.test('rejeita quando falta o nonce', async () => {
  const secret = 'client-secret-teste';
  const rawBody = '{}';
  Deno.env.set('BLING_WEBHOOK_SECRET', secret);
  try {
    const signature = await hmacHex(secret, rawBody);
    const req = new Request('https://local/bling-webhook', {
      method: 'POST',
      headers: {
        'X-Bling-Signature-256': `sha256=${signature}`,
        'x-webhook-timestamp': String(Date.now()),
      },
      body: rawBody,
    });
    const result = await authenticateWebhook(fakeSupabase, {
      provider: 'bling',
      req,
      rawBody,
      corsHeaders,
    });
    assertEquals(result.ok, false);
    if (!result.ok) assertEquals(result.reason, 'nonce_missing');
  } finally {
    Deno.env.delete('BLING_WEBHOOK_SECRET');
  }
});

// E-168 (complemento): timestamp e nonce assinados junto ao corpo, token com
// anti-replay, nonce fail-closed e corte do modo legado.

async function autentica(
  headers: Record<string, string>,
  rawBody: string,
  supabase: SupabaseClient = fakeSupabase
) {
  return await authenticateWebhook(supabase, {
    provider: 'bling',
    req: new Request('https://local/bling-webhook', { method: 'POST', headers, body: rawBody }),
    rawBody,
    corsHeaders,
  });
}

async function comSegredo(fn: (secret: string) => Promise<void>, legado?: string) {
  const secret = 'client-secret-teste';
  Deno.env.set('BLING_WEBHOOK_SECRET', secret);
  if (legado !== undefined) Deno.env.set('WEBHOOK_AUTH_LEGADO', legado);
  try {
    await fn(secret);
  } finally {
    Deno.env.delete('BLING_WEBHOOK_SECRET');
    Deno.env.delete('WEBHOOK_AUTH_LEGADO');
  }
}

Deno.test('E-168: aceita HMAC de timestamp.nonce.corpo', async () => {
  await comSegredo(async (secret) => {
    const rawBody = '{"event":"x"}';
    const ts = String(Date.now());
    const sig = await hmacHex(secret, `${ts}.n-assinado.${rawBody}`);
    const result = await autentica(
      {
        'X-Bling-Signature-256': `sha256=${sig}`,
        'x-webhook-timestamp': ts,
        'x-webhook-nonce': 'n-assinado',
      },
      rawBody
    );
    assertEquals(result, { ok: true, mode: 'hmac' });
  }, 'off');
});

Deno.test('E-168: HMAC capturado não vale com timestamp e nonce novos', async () => {
  await comSegredo(async (secret) => {
    const rawBody = '{"event":"x"}';
    const tsOriginal = String(Date.now() - 60_000);
    const sig = await hmacHex(secret, `${tsOriginal}.n-original.${rawBody}`);
    const result = await autentica(
      {
        'X-Bling-Signature-256': `sha256=${sig}`,
        'x-webhook-timestamp': String(Date.now()),
        'x-webhook-nonce': 'n-forjado',
      },
      rawBody
    );
    assertEquals(result.ok, false);
    if (!result.ok) {
      assertEquals(result.reason, 'invalid_signature');
      assertEquals(result.response.status, 401);
    }
  });
});

// RISCO CONHECIDO (fixa o comportamento atual, não o desejado): com o modo
// legado no padrão (env ausente = ligado), um HMAC só do corpo capturado é
// reaceito com timestamp/nonce novos, porque a assinatura não os cobre; o
// nonce só barra a cópia exata. Fecha com WEBHOOK_AUTH_LEGADO=off (teste
// seguinte). Quando o padrão virar desligado, este teste deve ser invertido.
Deno.test('E-168: legado padrão reaceita HMAC só do corpo com nonce novo', async () => {
  await comSegredo(async (secret) => {
    const rawBody = '{"event":"capturado"}';
    const sig = await hmacHex(secret, rawBody);
    const original = await autentica(headersAntiReplay(sig, 'n-capturado-1'), rawBody);
    assertEquals(original, { ok: true, mode: 'hmac' });

    // Cópia exata (mesmo nonce): o anti-replay barra.
    const copia = await autentica(headersAntiReplay(sig, 'n-capturado-1'), rawBody);
    assertEquals(copia.ok, false);
    if (!copia.ok) assertEquals(copia.reason, 'replay');

    // Mesma assinatura com timestamp/nonce trocados: passa (risco em aberto).
    const reenvio = await autentica(headersAntiReplay(sig, 'n-forjado-2'), rawBody);
    assertEquals(reenvio, { ok: true, mode: 'hmac' });
  });
});

Deno.test('E-168: com WEBHOOK_AUTH_LEGADO=off, HMAC só do corpo é recusado', async () => {
  await comSegredo(async (secret) => {
    const rawBody = '{}';
    const sig = await hmacHex(secret, rawBody);
    const result = await autentica(headersAntiReplay(sig, 'n-legado-off'), rawBody);
    assertEquals(result.ok, false);
    if (!result.ok) {
      assertEquals(result.reason, 'unsigned_timestamp');
      assertEquals(result.response.status, 401);
    }
  }, 'off');
});

Deno.test('E-168: token com timestamp/nonce passa pelo anti-replay (409 no reenvio)', async () => {
  await comSegredo(async (secret) => {
    const headers = () => ({
      'x-webhook-token': secret,
      'x-webhook-timestamp': String(Date.now()),
      'x-webhook-nonce': 'n-token',
    });
    assertEquals(await autentica(headers(), '{}'), { ok: true, mode: 'token' });
    const segunda = await autentica(headers(), '{}');
    assertEquals(segunda.ok, false);
    if (!segunda.ok) assertEquals(segunda.response.status, 409);

    const velho = await autentica(
      {
        'x-webhook-token': secret,
        'x-webhook-timestamp': String(Date.now() - 10 * 60 * 1000),
        'x-webhook-nonce': 'n-token-velho',
      },
      '{}'
    );
    assertEquals(velho.ok, false);
    if (!velho.ok) assertEquals(velho.reason, 'timestamp_out_of_window');
  });
});

Deno.test('E-168: token sem timestamp/nonce só passa no modo legado', async () => {
  await comSegredo(async (secret) => {
    assertEquals(await autentica({ 'x-webhook-token': secret }, '{}'), {
      ok: true,
      mode: 'token',
    });
  });
  await comSegredo(async (secret) => {
    const result = await autentica({ 'x-webhook-token': secret }, '{}');
    assertEquals(result.ok, false);
    if (!result.ok) {
      assertEquals(result.reason, 'timestamp_missing');
      assertEquals(result.response.status, 401);
    }
  }, 'off');
});

Deno.test('E-168: falha ao gravar o nonce fecha a porta (503)', async () => {
  await comSegredo(async (secret) => {
    const rawBody = '{}';
    const sig = await hmacHex(secret, rawBody);
    const semTabela = fakeSupabaseCom({ code: '42P01', message: 'relation does not exist' });
    const result = await autentica(headersAntiReplay(sig, 'n-sem-tabela'), rawBody, semTabela);
    assertEquals(result.ok, false);
    if (!result.ok) {
      assertEquals(result.reason, 'nonce_store_unavailable');
      assertEquals(result.response.status, 503);
    }
  });
});
