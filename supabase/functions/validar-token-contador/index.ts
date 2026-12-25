// ============================================
// Edge Function: validar-token-contador
// Valida JWT do contador e retorna dashboard mínimo (read-only)
// PÚBLICA — não exige Authorization header
// ============================================
import { verify as verifyJwt } from 'https://deno.land/x/djwt@v3.0.2/mod.ts';
import { createLogger } from '../_shared/observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { corsHeaders, corsHeadersPara } from '../_shared/cors.ts';
import { excedeuRateLimitAuth } from '../_shared/rate-limit-auth.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { type DepsServico, depsServicoPadrao } from '../_shared/handler-deps.ts';
import { resolverChaveAssinatura } from '../_shared/contador/assinatura.ts';
import { _TokenSchema } from './schema.ts';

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

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const log = createLogger('validar-token-contador', getRequestId(req));
  // Rota pública que valida assinatura de JWT: limite antes de criptografia.
  const excedido = await excedeuRateLimitAuth(deps.supabase(), req, corsHeaders, {
    endpoint: 'validar-token-contador',
    limit: 30,
  });
  if (excedido) return excedido;
  const startedAt = Date.now();

  try {
    const _raw = await req.json().catch(() => ({}));
    const _v = await validateContract(_TokenSchema, _raw, req);
    if (!_v.success) return _v.response;
    const { token } = _v.data;
    if (!token || typeof token !== 'string') {
      return res({ error: 'Token ausente' }, 400);
    }

    // Com a chave dedicada provisionada, SÓ ela valida — manter as
    // legadas na lista manteria um token forjado com chave comprometida
    // válido para sempre. Sem ela sobra apenas SUPABASE_JWT_SECRET, como
    // legado datado; a SERVICE_ROLE_KEY saiu da cadeia (etapa 175).
    const chaves = resolverChaveAssinatura(deps.env).candidatas;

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
    if (!rawToken || !empresaId) return problem(req, 'VALIDATION_ERROR', 'Token malformado');

    const tokenHash = await sha256Hex(rawToken);
    const admin = deps.supabase();

    const { data: convite } = await admin
      .from('convites_contador')
      .select('id, empresa_id, email, expires_at, accepted_at, revoked_at')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (!convite) return res({ error: 'Convite não encontrado' }, 404);
    if (convite.revoked_at) return res({ error: 'Convite revogado' }, 403);
    if (new Date(convite.expires_at) < new Date()) {
      return res({ error: 'Convite expirado' }, 403);
    }

    // Marca aceite na primeira visita. O link vale até expirar ou ser revogado
    // (FIN-21: 7 dias): a tela do contador revalida a cada abertura, então
    // uso único o trancaria fora no primeiro recarregamento. `is('accepted_at',
    // null)` torna o aceite atômico: duas visitas simultâneas não o regravam.
    if (!convite.accepted_at) {
      const { error: aceiteErro } = await admin
        .from('convites_contador')
        .update({ accepted_at: new Date().toISOString() })
        .eq('id', convite.id)
        .is('accepted_at', null);
      if (aceiteErro) {
        log.error('aceite_nao_gravado', { context: { convite_id: convite.id } });
        return problem(req, 'INTERNAL', 'Não foi possível registrar o acesso agora');
      }
    }
    // Cada abertura fica no log: é a trilha de quem viu o painel e quando.
    log.info('acesso_contador', { context: { convite_id: convite.id, empresa_id: empresaId } });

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
