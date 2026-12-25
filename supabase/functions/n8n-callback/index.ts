// n8n-callback — recebe callbacks do n8n para materializar ações no banco.
// Autenticado por HMAC-SHA256 do body (x-n8n-signature: sha256=<hex>),
// com fallback transitório para segredo estático (x-n8n-secret) durante
// migração do N8N. E-168: `N8N_CALLBACK_SEGREDO_ESTATICO=off` desliga o
// fallback sem redeploy assim que o N8N enviar só HMAC.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  VALIDATION_ERROR_CODE,
  createValidationErrorResponse,
} from '../_shared/contract-response.ts';
import { z } from '../_shared/zod.ts';
import { corsHeaders, corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { captureException } from '../_shared/sentry.ts';
import { timingSafeEqual } from '../_shared/string-utils.ts';
import { validateVersionedContract } from '../_shared/versioned-contract.ts';
import { contratoN8n, type schema } from './schema.ts';
import { montarTaskRow } from './create-task.ts';
import { rateLimitPorIp } from '../_shared/webhook-pipeline.ts';
import { problem } from '../_shared/http-errors.ts';
import {
  processWithIdempotency,
  serviceClient,
  type WebhookClaim,
  type WebhookFailureResult,
} from '../_shared/webhook-idempotency.ts';
const log = createLogger('n8n-callback');

type Action = z.infer<typeof schema>['action'];
type CallbackBody = z.infer<typeof schema>;
type InsertResult = { data: unknown; error: { message: string } | null };
type AwaitableInsertResult = PromiseLike<InsertResult> | Promise<InsertResult>;

const ALLOWED_ALERT_SEVERITY = new Set(['info', 'warning', 'critical', 'low', 'medium', 'high']);

/** E-179: o que a execução idempotente devolve — claim no banco + resultado/falha. */
export interface Processamento {
  claim: WebhookClaim;
  result?: unknown;
  failure?: WebhookFailureResult;
}

/**
 * Superfície do client que este módulo usa. Alias nomeada (em vez de
 * `HandlerDeps['admin']` inline) porque a expansão no tipo de retorno de
 * `processarComIdempotencia` estourava o limite de instanciação do TS (TS2589).
 */
export type AdminCallback = HandlerDeps['admin'];

/** Contrato do integrador violado com o payload já parseado: vira 422, não 500. */
class ErroContrato extends Error {}

/** O helper de idempotência embrulha a exceção; o sinal viaja em `cause`. */
function ehFalhaDeContrato(error: unknown): boolean {
  let atual: unknown = error;
  for (let i = 0; i < 5 && atual instanceof Error; i++) {
    if ((atual as { naoRetentavel?: boolean }).naoRetentavel === true) return true;
    atual = (atual as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * Marca a falha em `failure.cause` também: o erro atravessa o helper de
 * idempotência (que embrulha exceção em falha retryable), e só a classe não
 * sobrevive a essa travessia — o handler precisa dos dois sinais para não
 * responder 500 e fazer o N8N reentregar para sempre.
 */
function exigirContrato(condicao: boolean, mensagem: string): void {
  if (condicao) return;
  throw Object.assign(new ErroContrato(mensagem), { naoRetentavel: true });
}

/** Assinatura do processador idempotente, nomeada pelo mesmo motivo acima. */
export type ProcessadorCallback = HandlerDeps['processar'];

export interface HandlerDeps {
  getEnv: (name: string) => string | undefined;
  /** Lê o body bruto como bytes — necessário para HMAC e depois JSON.parse. */
  readBytes: (req: Request) => Promise<Uint8Array>;
  /** E-171: rate limit por IP, depois da auth e antes do parse. `Response` = 429. */
  rateLimit: (req: Request, corsHeaders: Record<string, string>) => Promise<Response | null>;
  admin: {
    from: (table: string) => {
      insert: (row: Record<string, unknown>) => {
        select: () => {
          single: () => AwaitableInsertResult;
        };
      };
      // Etapa 211: conferência de existência do tenant antes do INSERT. Tipado
      // como `unknown` de propósito: a cadeia `.select().eq().maybeSingle()`
      // tipada aqui estourava o limite de instanciação do TS (TS2589) em
      // `processWithIdempotency`, sem ganho real de segurança de tipo.
      select: (columns: string) => unknown;
    };
  };
  /**
   * E-179: claim atômico (RPC `webhook_claim`) em volta da escrita, para a
   * reentrega do N8N não duplicar tarefa/alerta/log. Injetável no teste.
   */
  processar: (args: {
    source: string;
    externalId: string;
    eventType: Action;
    payload: unknown;
  }) => Promise<Processamento>;
}

export function createHandler(deps: HandlerDeps) {
  return async (req: Request): Promise<Response> => {
    const corsHeaders = corsHeadersPara(req);
    // Ganha os headers de versão do contrato assim que o corpo é validado.
    let cabecalhos: Record<string, string> = corsHeaders;
    const res = (a: unknown, b = 200) => json(a, b, cabecalhos);

    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
    if (req.method !== 'POST') return res({ error: 'method_not_allowed' }, 405);

    // Ler body bruto para HMAC; re-usar para JSON.parse sem consumir o stream duas vezes
    let rawBytes: Uint8Array;
    try {
      rawBytes = await deps.readBytes(req);
    } catch {
      return createValidationErrorResponse(
        [{ path: '$', message: 'Corpo ilegível', code: 'invalid_body' }],
        corsHeaders,
        'Corpo ilegível'
      );
    }

    const secret = deps.getEnv('N8N_CALLBACK_SECRET');
    const authResult = await authorizeHmacOrSharedSecret(
      secret,
      rawBytes,
      req.headers.get('x-n8n-signature'),
      req.headers.get('x-n8n-secret'),
      segredoEstaticoPermitido(deps.getEnv('N8N_CALLBACK_SEGREDO_ESTATICO'))
    );
    if (!authResult.ok) return authResult.response;

    // E-171: auth → rate limit → parse → validate.
    const limitado = await deps.rateLimit(req, corsHeaders);
    if (limitado) return limitado;

    let raw: unknown;
    try {
      raw = JSON.parse(new TextDecoder().decode(rawBytes));
    } catch {
      return withCors(
        createValidationErrorResponse(
          [{ path: '$', message: 'JSON malformado', code: 'invalid_json' }],
          {},
          'JSON malformado'
        )
      );
    }

    // E-179: sem `event_id` (v1), a chave de idempotência é o hash do corpo bruto.
    const hashDoCorpo = await sha256(rawBytes);
    const parsed = validateVersionedContract(req, raw ?? {}, contratoN8n(hashDoCorpo));
    if (!parsed.success) {
      log.warn('payload_invalido', { status_code: parsed.response.status });
      return parsed.response;
    }
    cabecalhos = { ...corsHeaders, ...parsed.headers };
    const body: CallbackBody = parsed.data;

    try {
      // E-179: o N8N reentrega em timeout/5xx; o mesmo `event_id` colide.
      const externalId = body.event_id ?? hashDoCorpo;
      const { claim, result, failure } = await deps.processar({
        source: 'n8n',
        externalId,
        eventType: body.action,
        payload: body,
      });
      if (claim.alreadyProcessed) {
        return res({ ok: true, duplicated: true, action: body.action });
      }
      if (failure) {
        return res({ ok: false, will_retry: failure.willRetry, status: failure.status });
      }
      return res({ ok: true, action: body.action, result });
    } catch (error) {
      // Contrato violado (ex.: empresa_id que não existe) é erro do integrador:
      // 422 encerra o ciclo no n8n; 500 faria ele reentregar para sempre.
      if (error instanceof ErroContrato || ehFalhaDeContrato(error)) {
        return res(
          {
            code: VALIDATION_ERROR_CODE,
            message: 'Payload inválido',
            fields: [{ path: 'payload', message: mensagemErro(error), code: 'invalid_payload' }],
          },
          422
        );
      }
      const msg = mensagemErro(error);
      log.error('n8n-callback error:', {
        error_message: mensagemErro(msg),
        context: contextoErro(msg),
      });
      captureException(error, { function: 'n8n-callback' });
      return res({ error: msg }, 500);
    }
  };
}

/**
 * Verifica HMAC-SHA256 do body com N8N_CALLBACK_SECRET.
 * Header esperado: `x-n8n-signature: sha256=<hex>`.
 *
 * Fallback (compatibilidade transitória): se x-n8n-signature estiver ausente,
 * aceita x-n8n-secret com comparação timing-safe, emitindo aviso de migração.
 * Remover o bloco de fallback após o N8N ser atualizado para enviar HMAC.
 */
/** E-168: fallback estático vale até `N8N_CALLBACK_SEGREDO_ESTATICO=off`. */
export function segredoEstaticoPermitido(valor: string | undefined): boolean {
  const v = valor?.trim().toLowerCase();
  return !(v === 'off' || v === 'false' || v === '0' || v === 'desligado');
}

async function authorizeHmacOrSharedSecret(
  secret: string | undefined,
  body: Uint8Array,
  hmacHeader: string | null,
  staticHeader: string | null,
  aceitaEstatico: boolean
): Promise<{ ok: true } | { ok: false; response: Response }> {
  const normalizedSecret = secret?.trim();
  if (!normalizedSecret) {
    return { ok: false, response: json({ error: 'secret_not_configured' }, 503) };
  }

  // --- Tentativa 1: HMAC-SHA256 via x-n8n-signature ---
  if (hmacHeader) {
    const expectedHex = hmacHeader.startsWith('sha256=') ? hmacHeader.slice(7) : hmacHeader;
    try {
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(normalizedSecret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const sigBuffer = await crypto.subtle.sign(
        'HMAC',
        keyMaterial,
        body as unknown as BufferSource
      );
      const computedHex = Array.from(new Uint8Array(sigBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      if (!timingSafeEqual(computedHex, expectedHex)) {
        return { ok: false, response: json({ error: 'unauthorized' }, 401) };
      }
      return { ok: true };
    } catch {
      return { ok: false, response: json({ error: 'hmac_verification_failed' }, 401) };
    }
  }

  // --- Fallback: segredo estático x-n8n-secret (modo de migração) ---
  const normalizedStatic = staticHeader?.trim();
  if (!aceitaEstatico) {
    if (normalizedStatic) console.warn('[n8n-callback] x-n8n-secret recusado: fallback desligado.');
    return { ok: false, response: problem(undefined, 'UNAUTHORIZED', 'unauthorized') };
  }
  if (normalizedStatic && timingSafeEqual(normalizedSecret, normalizedStatic)) {
    console.warn(
      '[n8n-callback] Autenticação via segredo estático (x-n8n-secret). ' +
        'Configure o N8N para enviar x-n8n-signature: sha256=<HMAC-SHA256> e remova este fallback.'
    );
    return { ok: true };
  }

  return { ok: false, response: json({ error: 'unauthorized' }, 401) };
}

async function executeAction(admin: AdminCallback, body: CallbackBody): Promise<unknown> {
  const payload = body.payload;

  switch (body.action) {
    case 'create_task':
      // Etapa 210: activity_id e deal_id são NOT NULL em bitrix24_activities; a
      // linha é validada antes do insert para o fluxo receber um erro claro em
      // vez de um NOT NULL violation no banco.
      return await insertSingle(admin, 'bitrix24_activities', montarTaskRow(payload));
    case 'create_alert': {
      const severity = (asString(payload.severity) ?? 'warning').toLowerCase();
      if (!ALLOWED_ALERT_SEVERITY.has(severity)) {
        // O valor vem do payload do webhook: não ecoar na mensagem, que vai
        // para log e para a resposta.
        throw new Error('severity invalida');
      }
      // Etapa 211: sem empresa_id o trigger trg_alerts_set_empresa cai na
      // empresa mais antiga (auth.uid() e nulo com service_role) e o alerta
      // aparece para o tenant errado.
      const empresaId = asString(payload.empresa_id);
      const consultaEmpresa = admin.from('empresas').select('id') as {
        eq: (
          column: string,
          value: string | null
        ) => {
          maybeSingle: () => Promise<{ data: { id: string } | null; error: Error | null }>;
        };
      };
      const { data: empresa, error: empresaError } = await consultaEmpresa
        .eq('id', empresaId)
        .maybeSingle();
      if (empresaError) throw new Error(mensagemErro(empresaError));
      exigirContrato(empresa !== null, 'empresa_id inexistente');

      return await insertSingle(admin, 'alerts', {
        empresa_id: empresaId,
        type: asString(payload.type) ?? asString(payload.alert_type) ?? 'n8n_generated',
        severity,
        title: asString(payload.title) ?? 'Alerta via n8n',
        message: asString(payload.message) ?? asString(payload.description) ?? '',
        order_id: asString(payload.order_id),
        driver_id: asString(payload.driver_id),
        metadata: payload,
      });
    }
    case 'log':
      return await insertSingle(admin, 'audit_logs', {
        action: asString(payload.action) ?? 'n8n_callback',
        table_name: asString(payload.table_name) ?? 'n8n',
        record_id: asString(payload.record_id),
        new_data: payload,
      });
  }
}

async function insertSingle(
  admin: HandlerDeps['admin'],
  table: string,
  row: Record<string, unknown>
): Promise<unknown> {
  const { data, error } = await admin.from(table).insert(row).select().single();
  // O erro do supabase-js é objeto simples, não Error: sem envolver, quem trata
  // com `e instanceof Error` perde a mensagem e registra 'unknown'.
  if (error) throw new Error(mensagemErro(error));
  return data;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

async function sha256(value: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', value as unknown as BufferSource);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function processarComIdempotencia(admin: AdminCallback): ProcessadorCallback {
  // `serviceClient()` só é criado na chamada: os testes injetam `processar` e
  // não dependem de SUPABASE_URL.
  return async (args) => {
    const worker = serviceClient();
    const body = args.payload as CallbackBody;
    const { claim, result, failure } = await processWithIdempotency(worker, args, () =>
      executeAction(admin, body)
    );
    return { claim, result, failure };
  };
}

export function defaultDeps(): HandlerDeps {
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  return {
    getEnv: (name) => Deno.env.get(name),
    readBytes: async (req) => new Uint8Array(await req.arrayBuffer()),
    rateLimit: (req, corsHeaders) =>
      rateLimitPorIp(admin, { req, endpoint: 'n8n-callback', corsHeaders })(),
    admin,
    processar: processarComIdempotencia(admin),
  };
}

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function json(
  payload: unknown,
  status = 200,
  headers: Record<string, string> = corsHeaders
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

if (import.meta.main) {
  const handler = createHandler(defaultDeps());
  Deno.serve(
    withEdgeObservability('n8n-callback', async (req) => {
      const _t0 = Date.now();
      try {
        return await handler(req);
      } finally {
        log.info('request', { duration_ms: Date.now() - _t0 });
        await log.flush();
      }
    })
  );
}
