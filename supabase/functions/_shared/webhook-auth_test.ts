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
