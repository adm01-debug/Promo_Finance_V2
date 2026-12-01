import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { corsHeaders, corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { validatePayload } from '../_shared/validation.ts';
import { RequestSchema } from './schema.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

/** E-160: dependências injetáveis (validação do JWT, client de serviço, HTTP). */
export interface DepsSsoLogout {
  claimsDoToken: (authHeader: string) => Promise<{ sub: string; email?: string | null } | null>;
  supabase: () => SupabaseClient;
  fetch: typeof fetch;
}

const depsPadrao: DepsSsoLogout = {
  claimsDoToken: async (authHeader) => {
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsErr } = await userClient.auth.getClaims(token);
    if (claimsErr || !claimsData?.claims) return null;
    return {
      sub: claimsData.claims.sub as string,
      email: (claimsData.claims.email as string) ?? null,
    };
  },
  supabase: () => createClient(SUPABASE_URL, SERVICE_ROLE),
  fetch: (input, init) => fetch(input, init),
};

async function processar(req: Request, deps: DepsSsoLogout): Promise<Response> {
  const corsHeaders = corsHeadersPara(req);
  const res = (a: unknown, b = 200) => json(a, b, corsHeaders);

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return res({ error: 'Unauthorized' }, 401);
    }

    const claims = await deps.claimsDoToken(authHeader);
    if (!claims) return res({ error: 'Unauthorized' }, 401);

    const userId = claims.sub;
    const userEmail = claims.email ?? null;

    // E-167: sem provider_id (ou com return_origin que não é URL) é 422 de
    // contrato, com CORS e `fields[].path`.
    const validacao = validatePayload(RequestSchema, await safeJson(req), 'sso-logout', req);
    if (!validacao.success) return validacao.response;
    const providerId = validacao.data.provider_id;
    const returnOrigin: string = validacao.data.return_origin || new URL(req.url).origin;

    const admin = deps.supabase();
    const { data: provider } = await admin
      .from('sso_providers')
      .select('id, nome, tipo, slo_url, discovery_url, client_id')
      .eq('id', providerId)
      .maybeSingle();

    if (!provider) return res({ error: 'provider_not_found' }, 404);

    // Resolve end_session_endpoint
    let endSessionEndpoint: string | null = provider.slo_url;
    if (!endSessionEndpoint && provider.tipo === 'oidc' && provider.discovery_url) {
      try {
        const meta = await (await deps.fetch(provider.discovery_url)).json();
        endSessionEndpoint = meta.end_session_endpoint ?? null;
      } catch {
        /* ignore */
      }
    }

    const postLogoutRedirect = `${returnOrigin}/auth?slo=ok`;

    let logoutUrl: string | null = null;
    if (endSessionEndpoint) {
      const url = new URL(endSessionEndpoint);
      url.searchParams.set('post_logout_redirect_uri', postLogoutRedirect);
      if (provider.client_id) url.searchParams.set('client_id', provider.client_id);
      logoutUrl = url.toString();
    }

    // Audit
    await admin.from('sso_login_attempts').insert({
      provider_id: providerId,
      email: userEmail,
      success: true,
      error_code: 'slo_initiated',
      error_message: null,
      duration_ms: 0,
    });
    await admin.from('audit_logs').insert({
      user_id: userId,
      user_email: userEmail,
      action: 'LOGOUT',
      table_name: 'auth.users',
      record_id: userId,
      details: `SSO Single Logout via ${provider.nome}${logoutUrl ? '' : ' (sem end_session_endpoint — apenas local)'}`,
    });

    return res({ logout_url: logoutUrl, provider_nome: provider.nome });
  } catch (e) {
    return res({ error: e instanceof Error ? e.message : 'unexpected' }, 500);
  }
}

/** E-160: handler testável em memória (deps injetáveis). */
export function createHandler(deps: DepsSsoLogout = depsPadrao) {
  return (req: Request) => processar(req, deps);
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability('sso-logout', handler));
}

function json(body: unknown, status = 200, headers: Record<string, string> = corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}
async function safeJson(req: Request) {
  try {
    return await req.clone().json();
  } catch {
    return null;
  }
}
