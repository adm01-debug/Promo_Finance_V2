/**
 * Autenticação de webhooks públicos (entrada não autenticada por JWT).
 *
 * Todo webhook que escreve no banco com `service_role` precisa provar que a
 * requisição veio realmente do provedor. Sem isso qualquer pessoa na internet
 * pode forjar eventos (marcar cobranças como pagas/entregues, injetar trilha de
 * auditoria, poluir filas de sincronização).
 *
 * Modos aceitos, nesta ordem:
 *  1. Assinatura HMAC-SHA256 (hex ou base64) em um dos headers configurados
 *     pelo provedor, com anti-replay (timestamp + nonce). Formato novo: a base
 *     assinada é `${timestamp}.${nonce}.${corpoBruto}` — um HMAC capturado
 *     nesse formato não serve com timestamp/nonce novos. HMAC só do corpo é o
 *     formato legado.
 *  2. Token compartilhado estático em `x-webhook-token`, com o mesmo
 *     timestamp + nonce quando o remetente os envia.
 *
 * E-168 — modo legado (HMAC só do corpo; token sem timestamp/nonce): aceito
 * com aviso enquanto `WEBHOOK_AUTH_LEGADO` não for `off`, e o padrão (env
 * ausente) é LIGADO. RISCO ABERTO enquanto ele estiver ligado: a assinatura
 * legada não cobre timestamp/nonce, então um HMAC só do corpo capturado pode
 * ser reenviado indefinidamente trocando `x-webhook-timestamp` e
 * `x-webhook-nonce` — o nonce barra só a cópia exata. Hoje nenhum remetente
 * em produção assina `timestamp.nonce.corpo`; o anti-replay só fecha de fato
 * com `WEBHOOK_AUTH_LEGADO=off`, depois de migrar os remetentes.
 * TAREFA E-168 (data-alvo proposta 2027-01-31, confirmar com o dono):
 * (1) migrar n8n, Bitrix24, Bling e WhatsApp para assinar
 * `timestamp.nonce.corpo` ou mandar token + timestamp + nonce; (2) acompanhar
 * o aviso "assina só o corpo (legado)" nos logs até zerar; (3) setar o secret
 * `WEBHOOK_AUTH_LEGADO=off` e inverter o teste "legado padrão reaceita…".
 *
 * O segredo é lido de `integration_secrets` (tabela server-only, sem policies)
 * com fallback para variável de ambiente. Se nenhum segredo estiver
 * configurado a função FALHA FECHADA (503) — nunca aceita tráfego anônimo.
 */

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

/** Headers de assinatura conhecidos por provedor (ordem de preferência). */
const SIGNATURE_HEADERS: Record<string, readonly string[]> = {
  whatsapp: ['x-hub-signature-256', 'x-signature', 'x-webhook-signature'],
  bitrix24: ['x-bitrix-signature', 'x-signature', 'x-webhook-signature'],
  bling: ['x-bling-signature-256', 'x-bling-signature', 'x-signature', 'x-webhook-signature'],
};

const DEFAULT_SIGNATURE_HEADERS = ['x-signature', 'x-webhook-signature'] as const;

export interface WebhookAuthOk {
  ok: true;
  /** Como a requisição foi autenticada — útil para auditoria. */
  mode: 'hmac' | 'token';
}

export interface WebhookAuthFail {
  ok: false;
  /** Resposta pronta para retornar ao chamador. */
  response: Response;
  reason: string;
}

export type WebhookAuthResult = WebhookAuthOk | WebhookAuthFail;

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Compara strings sem vazar conteudo nem tamanho por tempo de execucao. */
async function equals(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(a)),
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(b)),
  ]);
  const ua = new Uint8Array(ha);
  const ub = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < ua.length; i++) diff |= ua[i] ^ ub[i];
  return diff === 0;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBase64(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

async function hmacSha256(secret: string, payload: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
}

/**
 * Recupera o segredo do provedor. `integration_secrets` tem precedência para
 * permitir rotação sem redeploy; o env serve de bootstrap.
 */
export async function resolveSecret(
  supabase: SupabaseClient,
  provider: string
): Promise<string | null> {
  const chave = `${provider}_webhook_secret`;

  try {
    const { data, error } = await supabase
      .from('integration_secrets')
      .select('valor')
      .eq('chave', chave)
      .maybeSingle();

    const valor = (data as { valor?: string } | null)?.valor?.trim();
    if (valor) return valor;

    // Compatibilidade com instalações antigas, nas quais a coluna se chama
    // `nome`. O fallback só ocorre quando o schema canônico (`chave`) não
    // existe; outros erros continuam fechando para o secret de ambiente.
    if (error?.code === '42703') {
      const legacy = await supabase
        .from('integration_secrets')
        .select('valor')
        .eq('nome', chave)
        .maybeSingle();
      const legacyValue = (legacy.data as { valor?: string } | null)?.valor?.trim();
      if (legacyValue) return legacyValue;
    }
  } catch (_err) {
    // Tabela indisponível não pode virar bypass — cai para o env abaixo.
  }

  const fromEnv = Deno.env.get(`${provider.toUpperCase()}_WEBHOOK_SECRET`)?.trim();
  return fromEnv || null;
}

/**
 * E-168: janela aceita para o timestamp do remetente. 5 minutos cobre a folga
 * normal de retry dos provedores e limita a vida de uma assinatura capturada.
 */
export const JANELA_TIMESTAMP_MS = 5 * 60 * 1000;

/** Headers de timestamp aceitos (provedor ou genericamente o nosso). */
const TIMESTAMP_HEADERS = [
  'x-webhook-timestamp',
  'x-bitrix-timestamp',
  'x-bling-timestamp',
  'x-timestamp',
] as const;

const NONCE_HEADER = 'x-webhook-nonce';

/**
 * Le o timestamp do header e valida a janela. Retorna `null` quando nao ha
 * timestamp, ou o motivo da rejeicao. Aceita segundos ou milissegundos.
 */
function validaTimestamp(req: Request): { ok: true } | { ok: false; reason: string } {
  const bruto = lerTimestamp(req);
  if (!bruto) return { ok: false, reason: 'timestamp_missing' };

  const n = Number(bruto);
  if (!Number.isFinite(n) || n <= 0) return { ok: false, reason: 'timestamp_invalid' };

  // Segundos (10 digitos) vs milissegundos (13 digitos).
  const ms = n < 1e12 ? n * 1000 : n;
  if (Math.abs(Date.now() - ms) > JANELA_TIMESTAMP_MS) {
    return { ok: false, reason: 'timestamp_out_of_window' };
  }
  return { ok: true };
}

/**
 * Reserva o nonce na chave (source, nonce) de `webhook_nonce`. O indice
 * unico e o arbitro: a primeira requisicao ganha, o reenvio falha. Isso e o
 * que impede reusar a mesma assinatura com um externalId sintetico novo.
 * E-168: falha fechada — sem conseguir gravar o nonce nao ha como provar que
 * nao e replay, entao a requisicao e recusada (503, o provedor reenvia).
 */
async function reservaNonce(
  supabase: SupabaseClient,
  provider: string,
  nonce: string
): Promise<'reservado' | 'repetido' | 'erro'> {
  try {
    const { error } = await supabase.from('webhook_nonce').insert({ source: provider, nonce });
    if (!error) return 'reservado';
    // 23505 = unique_violation: nonce ja usado.
    if (error.code === '23505') return 'repetido';
    console.error(`[webhook-auth] Nao foi possivel reservar nonce: ${error.message}`);
    return 'erro';
  } catch (err) {
    console.error(
      `[webhook-auth] Nao foi possivel reservar nonce: ${err instanceof Error ? err.message : String(err)}`
    );
    return 'erro';
  }
}

/** `WEBHOOK_AUTH_LEGADO=off` desliga HMAC só do corpo e token sem timestamp/nonce. */
export function modoLegadoPermitido(): boolean {
  const v = Deno.env.get('WEBHOOK_AUTH_LEGADO')?.trim().toLowerCase();
  return !(v === 'off' || v === 'false' || v === '0' || v === 'desligado');
}

function lerTimestamp(req: Request): string | null {
  for (const h of TIMESTAMP_HEADERS) {
    const v = req.headers.get(h)?.trim();
    if (v) return v;
  }
  return null;
}

/** Janela de tempo + nonce de uso unico. `null` = passou. */
async function verificaAntiReplay(
  supabase: SupabaseClient,
  provider: string,
  req: Request,
  corsHeaders: Record<string, string>
): Promise<WebhookAuthFail | null> {
  const ts = validaTimestamp(req);
  if (!ts.ok) {
    console.warn(`[webhook-auth] ${ts.reason} para "${provider}".`);
    return {
      ok: false,
      reason: ts.reason,
      response: jsonResponse({ error: 'Requisi\u00e7\u00e3o expirada' }, 401, corsHeaders),
    };
  }

  const nonce = req.headers.get(NONCE_HEADER)?.trim();
  if (!nonce) {
    console.warn(`[webhook-auth] nonce ausente para "${provider}".`);
    return {
      ok: false,
      reason: 'nonce_missing',
      response: jsonResponse({ error: 'Requisi\u00e7\u00e3o sem identificador' }, 401, corsHeaders),
    };
  }

  const reserva = await reservaNonce(supabase, provider, nonce);
  if (reserva === 'repetido') {
    console.warn(`[webhook-auth] replay detectado para "${provider}".`);
    return {
      ok: false,
      reason: 'replay',
      response: jsonResponse({ error: 'Requisi\u00e7\u00e3o repetida' }, 409, corsHeaders),
    };
  }
  if (reserva === 'erro') {
    return {
      ok: false,
      reason: 'nonce_store_unavailable',
      response: jsonResponse({ error: 'Webhook indispon\u00edvel' }, 503, corsHeaders),
    };
  }
  return null;
}

/**
 * Autentica um webhook. Deve ser chamada com o corpo BRUTO (texto), antes de
 * qualquer `JSON.parse`, porque a assinatura cobre os bytes originais.
 */
export async function authenticateWebhook(
  supabase: SupabaseClient,
  params: {
    provider: keyof typeof SIGNATURE_HEADERS | string;
    req: Request;
    rawBody: string;
    corsHeaders: Record<string, string>;
  }
): Promise<WebhookAuthResult> {
  const { provider, req, rawBody, corsHeaders } = params;

  const secret = await resolveSecret(supabase, provider);
  if (!secret) {
    console.error(
      `[webhook-auth] Segredo ausente para "${provider}" — requisição rejeitada (fail-closed).`
    );
    return {
      ok: false,
      reason: 'secret_not_configured',
      response: jsonResponse({ error: 'Webhook não configurado' }, 503, corsHeaders),
    };
  }

  // 1) Assinatura HMAC. Base nova: `${timestamp}.${nonce}.${corpo}`; legado: corpo.
  const headers = SIGNATURE_HEADERS[provider] ?? DEFAULT_SIGNATURE_HEADERS;
  const timestamp = lerTimestamp(req);
  const nonce = req.headers.get(NONCE_HEADER)?.trim();
  for (const header of headers) {
    const provided = req.headers.get(header)?.trim();
    if (!provided) continue;

    // Alguns provedores prefixam com o algoritmo (`sha256=...`).
    const normalized = provided.replace(/^sha256=/i, '').trim();
    const confere = async (base: string) => {
      const digest = await hmacSha256(secret, base);
      const hex = await equals(normalized.toLowerCase(), toHex(digest));
      const b64 = await equals(normalized, toBase64(digest));
      return hex || b64;
    };

    const assinaTimestamp =
      timestamp !== null && !!nonce && (await confere(`${timestamp}.${nonce}.${rawBody}`));
    const soCorpo = !assinaTimestamp && (await confere(rawBody));

    if (assinaTimestamp || soCorpo) {
      if (soCorpo) {
        if (!modoLegadoPermitido()) {
          console.warn(`[webhook-auth] HMAC sem timestamp assinado para "${provider}".`);
          return {
            ok: false,
            reason: 'unsigned_timestamp',
            response: jsonResponse({ error: 'Assinatura inválida' }, 401, corsHeaders),
          };
        }
        console.warn(
          `[webhook-auth] "${provider}" assina só o corpo (legado) — assine ` +
            'timestamp.nonce.corpo antes de WEBHOOK_AUTH_LEGADO=off.'
        );
      }
      const falha = await verificaAntiReplay(supabase, provider, req, corsHeaders);
      if (falha) return falha;
      return { ok: true, mode: 'hmac' };
    }

    console.warn(`[webhook-auth] Assinatura inválida para "${provider}" em ${header}.`);
    return {
      ok: false,
      reason: 'invalid_signature',
      response: jsonResponse({ error: 'Assinatura inválida' }, 401, corsHeaders),
    };
  }

  // 2) Token compartilhado (provedores sem suporte a HMAC). Com timestamp ou
  // nonce presentes, passam pelo mesmo anti-replay do HMAC.
  const token = req.headers.get('x-webhook-token')?.trim();
  if (token && (await equals(token, secret))) {
    if (timestamp !== null || nonce) {
      const falha = await verificaAntiReplay(supabase, provider, req, corsHeaders);
      if (falha) return falha;
    } else if (!modoLegadoPermitido()) {
      console.warn(`[webhook-auth] token sem timestamp/nonce para "${provider}".`);
      return {
        ok: false,
        reason: 'timestamp_missing',
        response: jsonResponse({ error: 'Requisi\u00e7\u00e3o expirada' }, 401, corsHeaders),
      };
    } else {
      console.warn(
        `[webhook-auth] "${provider}" usa x-webhook-token sem timestamp/nonce (legado).`
      );
    }
    return { ok: true, mode: 'token' };
  }

  console.warn(`[webhook-auth] Requisição sem credencial válida para "${provider}".`);
  return {
    ok: false,
    reason: 'missing_credential',
    response: jsonResponse({ error: 'Não autorizado' }, 401, corsHeaders),
  };
}
