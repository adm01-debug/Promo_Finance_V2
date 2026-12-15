// Edge Function: validate-ip-geo
// Validação de IP/Geo no servidor (não pode ser bypassada pelo cliente).
// - Resolve IP real via headers do proxy (cf-connecting-ip, x-forwarded-for)
// - Consulta geolocalização server-side
// - Aplica regras de allowlist (allowed_ips, allowed_countries)
// - Registra tentativa em auth_logs para rastreabilidade
//
// Rota: POST /functions/v1/validate-ip-geo
// Body: { email?: string } | { session_id: uuid }
// Resposta: { allowed: boolean, reason?: string, ip: string, country: string|null }
//
// Com `session_id` (E-012), grava o IP resolvido aqui em user_sessions.ip_address
// com o JWT do chamador (RLS: só a própria sessão) — o navegador não informa IP.
// Resposta: { recorded: boolean, ip: string|null }
//
// verify_jwt = false — chamada antes do login. Não retorna dados sensíveis.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { validateContract } from '../_shared/contract-validator.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';

// max(254): limite prático de RFC 5321 — evita gravar strings arbitrariamente
// grandes em auth_logs.metadata.email_informado (endpoint pré-login, sem auth).
const _IpGeoSchema = z
  .object({
    email: z.string().email().max(254).optional(),
    session_id: z.string().uuid().optional(),
  })
  .partial();

interface GeoLookup {
  ip: string;
  country: string | null;
  source: 'ipapi' | 'ipwho' | 'none';
}

async function resolveClientIp(req: Request): Promise<string | null> {
  // Prioridade: CF-Connecting-IP > X-Real-IP > primeiro IP em X-Forwarded-For
  const cf = req.headers.get('cf-connecting-ip');
  if (cf) return cf.trim();
  const real = req.headers.get('x-real-ip');
  if (real) return real.trim();
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]?.trim() || null;
  return null;
}

async function lookupGeo(ip: string): Promise<GeoLookup> {
  // Tenta ipapi.co primeiro
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch(`https://ipapi.co/${ip}/json/`, { signal: ctrl.signal });
    clearTimeout(t);
    if (r.ok) {
      const j = await r.json();
      if (j && !j.error) {
        return { ip, country: j.country_code ?? null, source: 'ipapi' };
      }
    }
  } catch {
    // fallback abaixo
  }
  // Fallback: ipwho.is
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const r = await fetch(`https://ipwho.is/${ip}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (r.ok) {
      const j = await r.json();
      if (j?.success !== false) {
        return { ip, country: j.country_code ?? null, source: 'ipwho' };
      }
    }
  } catch {
    // ignore
  }
  return { ip, country: null, source: 'none' };
}

Deno.serve(
  withEdgeObservability('validate-ip-geo', async (req: Request) => {
    const corsHeaders = corsHeadersPara(req);

    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) {
      return problem(req, 'INTERNAL', 'server_misconfigured');
    }
    const admin = createClient(url, key);

    let body: { email?: string; session_id?: string } = {};
    try {
      const _raw = await req.json();
      const _v = await validateContract(_IpGeoSchema, _raw, req);
      if (!_v.success) return _v.response;
      body = _v.data as { email?: string; session_id?: string };
    } catch {
      // ok — body opcional
    }
    const email = (body.email ?? '').toString().toLowerCase().trim() || null;

    const ip = await resolveClientIp(req);

    // E-012: registro do IP da sessão (pós-login). A escrita usa o JWT de quem
    // chamou (não o service_role): a RLS de user_sessions ("Users can update own
    // sessions") só deixa gravar na sessão do próprio usuário; anon ou sessão de
    // outro usuário atualizam 0 linhas.
    if (body.session_id) {
      const json = (b: unknown, status = 200) =>
        new Response(JSON.stringify(b), {
          status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
      const authHeader = req.headers.get('Authorization');
      if (!anonKey || !authHeader) return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      if (!ip) return json({ recorded: false, ip: null });
      const clienteDoUsuario = createClient(url, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: linhas, error: upErr } = await clienteDoUsuario
        .from('user_sessions')
        .update({ ip_address: ip })
        .eq('id', body.session_id)
        .select('id');
      return json({ recorded: !upErr && (linhas?.length ?? 0) > 0, ip });
    }
    if (!ip) {
      // Sem IP resolvido, não podemos afirmar bloqueio nem liberação — negar por padrão
      // é seguro, mas quebraria previews sem proxy. Optamos por permitir e registrar.
      await admin
        .from('auth_logs')
        .insert({
          event_type: 'ip_geo_validation_no_ip',
          metadata: {
            // email_informado não é validado contra auth.users — é o valor bruto
            // enviado pelo caller (endpoint pré-login, sem autenticação). Nunca
            // tratar como identidade confirmada em análises forenses.
            email_informado: email,
            headers: {
              'x-forwarded-for': req.headers.get('x-forwarded-for'),
              'cf-connecting-ip': req.headers.get('cf-connecting-ip'),
            },
          },
        })
        .then(
          () => {},
          () => {}
        );
      return new Response(
        JSON.stringify({ allowed: true, reason: 'ip_unresolved', ip: null, country: null }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Rate limit por IP: endpoint pré-login (sem auth) que agora grava em
    // auth_logs a cada chamada (ver correção do insert quebrado acima) — sem
    // limite, um atacante gera volume arbitrário em metadata.email_informado.
    // fail-open, consistente com a postura do resto desta função (linha ~107).
    const rl = await checkRateLimit(admin, {
      endpoint: 'validate-ip-geo',
      ip,
      limit: 30,
      windowSeconds: 60,
      userAgent: req.headers.get('user-agent'),
      failureMode: 'open',
    });
    if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

    // 1) IP bloqueado?
    const { data: ipBlocked } = await admin.rpc('is_ip_blocked', { p_ip_address: ip });
    if (ipBlocked === true) {
      await admin
        .from('auth_logs')
        .insert({
          event_type: 'ip_geo_validation_blocked_ip',
          ip_address: ip,
          metadata: { reason: 'blocked_ip', email_informado: email },
        })
        .then(
          () => {},
          () => {}
        );
      return new Response(
        JSON.stringify({ allowed: false, reason: 'blocked_ip', ip, country: null }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2) IP na allowlist? (bypass positivo)
    const { data: ipAllowed } = await admin.rpc('is_ip_allowed_for_login', { _ip: ip });

    // 3) Geo
    const geo = await lookupGeo(ip);
    let allowed = true;
    let reason: string | undefined;

    if (ipAllowed === false) {
      // Se há entradas em allowed_ips e este IP não está, negar.
      // A função retorna false apenas quando existe pelo menos uma regra ativa
      // e nenhuma bate — mantém compat: se tabela vazia, política = permissiva.
      // (Documentado em .lovable/memory/features/... se aplicável)
      allowed = false;
      reason = 'ip_not_allowlisted';
    }

    // País bloqueado pelo admin (geo_blocks: block_type 'full' ou 'login_only',
    // com expiração opcional — is_country_blocked já aplica is_blocked/expires_at).
    // Fail-open se o RPC falhar, como no restante desta função.
    if (allowed && geo.country) {
      const { data: countryBlocked } = await admin.rpc('is_country_blocked', {
        _country_code: geo.country,
      });
      if (countryBlocked === true) {
        allowed = false;
        reason = 'country_blocked';
      }
    }

    if (allowed && geo.country) {
      const { data: countryAllowed } = await admin.rpc('is_country_allowed_for_login', {
        _country: geo.country,
      });
      if (countryAllowed === false) {
        allowed = false;
        reason = 'country_not_allowlisted';
      }
    }

    await admin
      .from('auth_logs')
      .insert({
        event_type: allowed ? 'ip_geo_validation_ok' : 'ip_geo_validation_denied',
        ip_address: ip,
        metadata: {
          country: geo.country,
          source: geo.source,
          reason: reason ?? null,
          email_informado: email,
        },
      })
      .then(
        () => {},
        () => {}
      );

    return new Response(JSON.stringify({ allowed, reason, ip, country: geo.country }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  })
);
