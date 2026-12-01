// ============================================
// Edge Function: validar-token-contador
// Valida JWT do contador e retorna dashboard mínimo (read-only)
// PÚBLICA — não exige Authorization header
// ============================================
import { verify as verifyJwt } from 'https://deno.land/x/djwt@v3.0.2/mod.ts';
import { createLogger } from '../_shared/observability.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { corsHeaders, corsHeadersPara } from '../_shared/cors.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { depsServicoPadrao, type DepsServico } from '../_shared/handler-deps.ts';
const _TokenSchema = z.object({ token: z.string().min(10) });

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function processar(req: Request, deps: DepsServico): Promise<Response> {
  const _t0 = Date.now();
  const corsHeaders = corsHeadersPara(req);
  const res = (a: unknown, b = 200) => json(a, b, corsHeaders);

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const log = createLogger('validar-token-contador', getRequestId(req));
  const startedAt = Date.now();

  try {
    const _raw = await req.json().catch(() => ({}));
    const _v = await validateContract(_TokenSchema, _raw, req);
    if (!_v.success) return _v.response;
    const { token } = _v.data;
    if (!token || typeof token !== 'string') {
      return res({ error: 'Token ausente' }, 400);
    }

    const SERVICE = deps.env('SUPABASE_SERVICE_ROLE_KEY')!;
    // Com a chave dedicada provisionada, SÓ ela valida — manter as
    // legadas na lista manteria um token forjado com chave comprometida
    // válido para sempre. Sem ela (instalações antigas), caem as
    // candidatas legadas não-vazias.
    const dedicada = deps.env('CONTADOR_INVITE_SECRET');
    const chaves =
      dedicada && dedicada.length > 0
        ? [dedicada]
        : [deps.env('SUPABASE_JWT_SECRET'), SERVICE].filter(
            (v): v is string => typeof v === 'string' && v.length > 0
          );

    let payload: Record<string, unknown> | null = null;
    for (const segredo of chaves) {
      try {
        payload = await verifyJwt(token, await importHmacKey(segredo));
        break;
      } catch {
        // tenta a próxima candidata
      }
    }
    if (!payload) {
      log.warn('jwt_invalid');
      return res({ error: 'Token inválido ou expirado' }, 401);
    }

    if (payload.role !== 'contador_readonly') {
      return res({ error: 'Token sem permissão' }, 403);
    }

    const rawToken = String(payload.sub ?? '');
    const empresaId = String(payload.empresa_id ?? '');
    if (!rawToken || !empresaId) return res({ error: 'Token malformado' }, 400);

    const tokenHash = await sha256Hex(rawToken);
    const admin = deps.supabase();

    const { data: convite } = await admin
      .from('convites_contador')
      .select('id, empresa_id, email, expires_at, accepted_at, revoked_at')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (!convite) return res({ error: 'Convite não encontrado' }, 404);
    if (convite.revoked_at) return res({ error: 'Convite revogado' }, 403);
    if (new Date(convite.expires_at) < new Date()) return res({ error: 'Convite expirado' }, 403);

    // Marca aceite na primeira visita
    if (!convite.accepted_at) {
      await admin
        .from('convites_contador')
        .update({ accepted_at: new Date().toISOString() })
        .eq('id', convite.id);
    }

    // Busca dados read-only da empresa
    const { data: empresa } = await admin
      .from('empresas')
      .select('id, razao_social, nome_fantasia, cnpj, regime_tributario')
      .eq('id', empresaId)
      .maybeSingle();

    if (!empresa) return res({ error: 'Empresa não encontrada' }, 404);

    log.info('fn_success', {
      duration_ms: Date.now() - startedAt,
      context: { empresa_id: empresaId },
    });

    return res(
      {
        success: true,
        empresa,
        convite: { email: convite.email, expires_at: convite.expires_at },
      },
      200
    );
  } catch (err) {
    log.error('fn_failure', {
      error_message: err instanceof Error ? err.message : String(err),
      duration_ms: Date.now() - startedAt,
    });
    return res({ error: 'Erro interno' }, 500);
  } finally {
    log.info('request', { duration_ms: Date.now() - _t0 });
    await log.flush();
  }
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsServico = depsServicoPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability('validar-token-contador', handler));
}

function json(body: unknown, status = 200, headers: Record<string, string> = corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}
