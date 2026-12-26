// ============================================
// Edge Function: convidar-contador
// Gera token assinado para acesso read-only e envia e-mail via Resend
// ============================================
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { create as createJwt, getNumericDate } from 'https://deno.land/x/djwt@v3.0.2/mod.ts';
import { createLogger } from '../_shared/observability.ts';
import { createValidationErrorResponse } from '../_shared/contract-response.ts';
import { corsHeaders, corsHeadersPara } from '../_shared/cors.ts';
import { problem } from '../_shared/http-errors.ts';
import { RequestSchema } from './schema.ts';
import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { type DepsServico, depsServicoPadrao } from '../_shared/handler-deps.ts';
import { resolverChaveAssinatura } from '../_shared/contador/assinatura.ts';
import { escaparHtml } from '../_shared/obrigacoes/digest.ts';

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

  const log = createLogger('convidar-contador', getRequestId(req));
  const startedAt = Date.now();
  log.info('fn_start');

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      log.warn('unauthorized_no_token');
      return res({ error: 'Unauthorized' }, 401);
    }

    const SUPABASE_URL = deps.env('SUPABASE_URL')!;
    const ANON = deps.env('SUPABASE_ANON_KEY')!;
    const SERVICE = deps.env('SUPABASE_SERVICE_ROLE_KEY')!;
    // SUPABASE_* não pode ser cadastrado como secret custom em edge fns —
    // CONTADOR_INVITE_SECRET é a chave dedicada (rotacionável) e é
    // obrigatória (env.manifest.json). SUPABASE_JWT_SECRET só é aceito como
    // legado datado; a SERVICE_ROLE_KEY não assina mais convites (etapa 175).
    // Fallback cego para a service key permitiria convite assinado com
    // credencial administrativa — se nenhuma chave existir, falha explícita.
    const { segredo: JWT_SECRET, origem } = resolverChaveAssinatura(deps.env);
    if (!JWT_SECRET) {
      log.error('contador_invite_secret_ausente');
      // 500 (e não o 503 de SECRET_MISSING) é o contrato histórico do app.
      return problem(req, 'INTERNAL', 'Configuração de convite ausente', undefined, undefined, 500);
    }
    log.info('assinatura_origem', { context: { origem } });

    const supaUser = createClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace('Bearer ', '');
    const { data: claims, error: claimsErr } = await supaUser.auth.getClaims(token);
    if (claimsErr || !claims?.claims?.sub) {
      log.warn('unauthorized_invalid_jwt');
      return res({ error: 'Unauthorized' }, 401);
    }
    const userId = claims.claims.sub as string;

    let rawBody: unknown;
    try {
      rawBody = JSON.parse(await req.text());
    } catch {
      return createValidationErrorResponse(
        [
          {
            path: '$',
            message: 'JSON malformado',
            code: 'invalid_json',
          },
        ],
        corsHeaders
      );
    }
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      log.warn('invalid_body', {
        context: { errors: parsed.error.flatten().fieldErrors },
      });
      return createValidationErrorResponse(parsed.error, corsHeaders);
    }
    const { empresa_id, email, nome, origin } = parsed.data;

    const admin = createClient(SUPABASE_URL, SERVICE);

    // Sem esta checagem, qualquer usuário autenticado do sistema (mesmo de
    // outra empresa) podia convidar um "contador" com acesso read-only de
    // 30 dias para QUALQUER empresa, bastando informar o empresa_id (IDOR).
    // Mesmo critério da RLS de convites_contador e da tela: vínculo ativo com a
    // empresa + papel global admin/financeiro (o papel do vínculo não conta).
    const [{ data: vinculo }, { data: isAdmin }, { data: isFinanceiro }] = await Promise.all([
      admin
        .from('user_empresas')
        .select('empresa_id')
        .eq('user_id', userId)
        .eq('empresa_id', empresa_id)
        .eq('ativo', true)
        .maybeSingle(),
      admin.rpc('has_role', { _user_id: userId, _role: 'admin' }),
      admin.rpc('has_role', { _user_id: userId, _role: 'financeiro' }),
    ]);
    if (!vinculo || !(isAdmin || isFinanceiro)) {
      log.warn('forbidden_empresa_access', { context: { empresa_id } });
      return res(
        {
          error: 'Sem permissão para convidar contador nesta empresa',
        },
        403
      );
    }

    // Gera token aleatório de 32 bytes (URL-safe)
    const rawBytes = new Uint8Array(32);
    crypto.getRandomValues(rawBytes);
    const rawToken = btoa(String.fromCharCode(...rawBytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    // JWT assinado contém payload, mas o que vai por e-mail é o rawToken
    // FIN-21: link do contador vale 7 dias. O token existia para durar um mes
    // inteiro mesmo depois do aceite, e nao havia como encurtar sem reemitir.
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const key = await importHmacKey(JWT_SECRET);
    const signedJwt = await createJwt(
      { alg: 'HS256', typ: 'JWT' },
      {
        sub: rawToken,
        empresa_id,
        role: 'contador_readonly',
        exp: getNumericDate(60 * 60 * 24 * 7),
      },
      key
    );

    const tokenHash = await sha256Hex(rawToken);

    const { data: convite, error: insertErr } = await admin
      .from('convites_contador')
      .insert({
        empresa_id,
        email,
        nome: nome ?? null,
        token_hash: tokenHash,
        expires_at: expiresAt.toISOString(),
        created_by: userId,
      })
      .select('id')
      .single();

    if (insertErr) {
      log.error('insert_failed', { error_message: insertErr.message });
      return res({ error: 'Falha ao registrar convite' }, 500);
    }

    // Envia e-mail direto pelo Resend (mesmo padrão das demais edges: api.resend.com).
    // O gateway connector-gateway.lovable.dev exigia LOVABLE_API_KEY, que não existe
    // neste projeto — o convite era gravado mas o e-mail nunca saía.
    const RESEND_API_KEY = deps.env('RESEND_API_KEY');
    const link = `${origin ?? deps.env('APP_URL') ?? 'https://promofinance.app'}/contador/${signedJwt}`;

    let emailSent = false;
    if (RESEND_API_KEY) {
      try {
        const html = `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a">
          <h2 style="margin:0 0 12px">Acesso de contador concedido</h2>
          <p>Olá${nome ? `, ${escaparHtml(nome)}` : ''}.</p>
          <p>Você recebeu acesso de leitura aos dados cadastrais desta empresa. O link abaixo é válido por 7 dias e pode ser revogado pela empresa a qualquer momento.</p>
          <p style="margin:24px 0">
            <a href="${link}" style="background:#2563eb;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:600">Acessar painel</a>
          </p>
          <p style="color:#64748b;font-size:12px">Se você não esperava este e-mail, ignore-o.</p>
        </div>`;

        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          // Etapa 183: gateway mudo prendia a edge ate o limite.
          signal: AbortSignal.timeout(15_000),
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${RESEND_API_KEY}`,
          },
          body: JSON.stringify({
            from: deps.env('RESEND_FROM') ?? 'PromoFinance <onboarding@resend.dev>',
            to: [email],
            subject: 'Seu acesso de contador',
            html,
          }),
        });
        emailSent = resp.ok;
        if (!resp.ok) {
          const txt = await resp.text();
          log.warn('email_send_failed', {
            status_code: resp.status,
            error_message: txt.slice(0, 200),
          });
        } else {
          log.info('email_sent', { context: { email } });
        }
      } catch (mailErr) {
        log.warn('email_exception', {
          error_message: mailErr instanceof Error ? mailErr.message : String(mailErr),
        });
      }
    } else {
      log.warn('email_skipped_missing_keys');
    }

    log.info('fn_success', {
      duration_ms: Date.now() - startedAt,
      context: { convite_id: convite.id, email_sent: emailSent },
    });

    return res(
      {
        success: true,
        convite_id: convite.id,
        link,
        email_sent: emailSent,
        expires_at: expiresAt.toISOString(),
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

/** Handler testável em memória (deps injetáveis) — padrão E-160. */
export function createHandler(deps: DepsServico = depsServicoPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability('convidar-contador', handler));
}

function json(body: unknown, status = 200, headers: Record<string, string> = corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}
