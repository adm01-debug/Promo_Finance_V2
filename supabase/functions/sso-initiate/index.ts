import { corsHeadersPara, origemCorsPermitida } from '../_shared/cors.ts';
import { getAppBaseUrl } from '../_shared/app-url.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';
import { RequestSchema } from './schema.ts';

// Discovery OIDC roda no caminho critico do login: 5 s (metade dos 10 s da
// validacao administrativa em sso-validate-config, que faz a MESMA chamada).
const OIDC_DISCOVERY_TIMEOUT_MS = 5000;

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function base64url(buf: ArrayBuffer | Uint8Array) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function origemRedirectPermitida(_req: Request, redirectTo: string): boolean {
  let alvo: URL;
  try {
    alvo = new URL(redirectTo);
  } catch {
    return false;
  }
  // Origin/referer da chamada são controláveis pelo solicitante — a allowlist
  // vem só de config (ALLOWED_ORIGINS + PUBLIC_APP_URL), nunca do request.
  if (origemCorsPermitida(alvo.origin)) return true;
  const appBase = getAppBaseUrl();
  if (appBase)
    try {
      return alvo.origin === new URL(appBase).origin;
    } catch {
      return false;
    }
  return false;
}

Deno.serve(
  withEdgeObservability('sso-initiate', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

    try {
      const raw = await req.json().catch(() => ({}));
      const { validatePayload } = await import('../_shared/validation.ts');
      const parsed = validatePayload(RequestSchema, raw, 'sso-initiate');
      if (!parsed.success)
        return problem(req, 'VALIDATION_ERROR', 'Payload inválido', parsed.details);
      const { provider_id, redirect_to } = parsed.data;

      // app_redirect alimenta os 302 do sso-callback — só origens confiáveis
      // (a origem da própria SPA ou PUBLIC_APP_URL) podem receber code/state.
      if (redirect_to && !origemRedirectPermitida(req, redirect_to))
        return problem(
          req,
          'VALIDATION_ERROR',
          'redirect_to não permitido',
          [{ path: 'redirect_to', message: 'Origem não permitida', code: 'custom' }],
          { reason: 'redirect_to_forbidden' }
        );

      const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
      const { data: provider, error } = await admin
        .from('sso_providers')
        .select('*')
        .eq('id', provider_id)
        .eq('ativo', true)
        .maybeSingle();

      if (error || !provider)
        return json({ error: 'Provedor não encontrado ou inativo' }, 404, corsHeaders);

      if (provider.tipo === 'saml') {
        // Supabase nativo cuida do SAML — devolve URL pronta
        const url = `${SUPABASE_URL}/auth/v1/sso?provider=${provider.id}&redirect_to=${encodeURIComponent(redirect_to || '')}`;
        return json({ redirect_url: url, type: 'saml' }, 200, corsHeaders);
      }

      // OIDC: descobre endpoints + monta authorize com PKCE
      let authEndpoint = provider.authorization_endpoint;
      let scopes = provider.scopes ?? ['openid', 'profile', 'email'];
      if (!authEndpoint && provider.discovery_url) {
        const { response: r, text: rText } = await fetchComTimeout(
          provider.discovery_url,
          {},
          OIDC_DISCOVERY_TIMEOUT_MS
        );
        if (!r.ok) return json({ error: 'Falha ao descobrir endpoints OIDC' }, 502, corsHeaders);
        const meta = JSON.parse(rText);
        authEndpoint = meta.authorization_endpoint;
      }
      if (!authEndpoint)
        return json({ error: 'authorization_endpoint indisponível' }, 400, corsHeaders);

      const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
      const challenge = base64url(
        await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
      );
      const state = base64url(crypto.getRandomValues(new Uint8Array(24)));
      const verifierHash = await sha256(verifier);

      // Rate limit: max 10 tentativas de SSO por provider_id nos últimos 5 min
      const windowStart = new Date(Date.now() - 5 * 60_000).toISOString();
      const { count: recentCount } = await admin
        .from('sso_login_attempts')
        .select('id', { count: 'exact', head: true })
        .eq('provider_id', provider.id)
        // Só attempts de initiate contam (state preenchido) — os logs de
        // callback (success/fail do sso-callback) inflavam a janela e
        // bloqueavam logins legítimos após poucos erros.
        .not('state', 'is', null)
        .gte('created_at', windowStart);
      if ((recentCount ?? 0) >= 10) {
        return json(
          { error: 'Muitas tentativas de SSO. Aguarde alguns minutos.' },
          429,
          corsHeaders
        );
      }

      const expires_at = new Date(Date.now() + 5 * 60_000).toISOString();
      const { error: erroEstado } = await admin.from('sso_login_attempts').insert({
        event_type: 'login_initiated',
        provider_id: provider.id,
        empresa_id: provider.empresa_id,
        success: false,
        state,
        code_verifier_hash: verifierHash,
        expires_at,
        app_redirect: redirect_to ?? null,
      });
      // Sem o estado gravado o retorno do provedor é recusado: melhor avisar aqui.
      if (erroEstado) {
        return problem(
          req,
          'INTERNAL',
          'Não foi possível iniciar o login SSO',
          undefined,
          undefined,
          undefined,
          corsHeaders
        );
      }

      const callback = `${SUPABASE_URL}/functions/v1/sso-callback`;
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: provider.client_id || '',
        redirect_uri: callback,
        scope: scopes.join(' '),
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256',
      });
      if (redirect_to) params.set('app_redirect', redirect_to);

      return json(
        {
          redirect_url: `${authEndpoint}?${params.toString()}`,
          verifier, // cliente armazena em sessionStorage para devolver no callback
          state,
          type: 'oidc',
        },
        200,
        corsHeaders
      );
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : 'Erro' }, 500, corsHeaders);
    }
  })
);

function json(data: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}
