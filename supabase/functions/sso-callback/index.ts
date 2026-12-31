import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { resolveClaim, resolveClaimArray } from './claims.ts';
import { getAppBaseUrl } from '../_shared/app-url.ts';
import { OidcCallbackSchema, SamlFinalizeSchema } from './schema.ts';
import { validatePayload } from '../_shared/validation.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SUPABASE_ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const PUBLIC_APP_URL = getAppBaseUrl();

type Admin = SupabaseClient;

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function decodeJwtPayload(jwt: string): Record<string, unknown> {
  const part = jwt.split('.')[1] || '';
  const pad = '='.repeat((4 - (part.length % 4)) % 4);
  const json = atob(part.replace(/-/g, '+').replace(/_/g, '/') + pad);
  return JSON.parse(json);
}

function getClientIp(req: Request): string | null {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip');
}

// resolveClaim / resolveClaimArray foram movidos para ./claims.ts
// para permitir testes unitários isolados.

/**
 * Lookup determinístico por email (não depende de paginação).
 * 1) tenta admin.auth.admin.listUsers com filter (Supabase >= 2.x suporta query)
 * 2) fallback: profiles.email -> id (profiles é mantido em sync por trigger handle_new_user)
 */
async function findUserByEmail(admin: Admin, email: string) {
  try {
    const { data } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1,
      // @ts-expect-error filter é suportado em runtime mas não tipado
      filter: `email.eq.${email}`,
    });
    const u = data?.users?.find((x) => x.email?.toLowerCase() === email);
    if (u) return u;
  } catch {
    /* falha silenciosa, vamos pro fallback */
  }
  // Fallback via profiles (id == auth.users.id)
  const { data: prof } = await admin
    .from('profiles')
    .select('id, email, full_name')
    .ilike('email', email)
    .maybeSingle();
  if (!prof) return null;
  const { data: full } = await admin.auth.admin.getUserById(prof.id);
  return full?.user ?? null;
}

/** Garante que apenas o vínculo recém-marcado fique como is_default. */
async function vincularEmpresaComoPadrao(
  admin: Admin,
  userId: string,
  empresaId: string,
  role: string
) {
  // Zera default em todos os outros vínculos do usuário
  await admin
    .from('user_empresas')
    .update({ is_default: false })
    .eq('user_id', userId)
    .neq('empresa_id', empresaId);

  // Upsert do vínculo alvo como padrão e ativo
  await admin.from('user_empresas').upsert(
    {
      user_id: userId,
      empresa_id: empresaId,
      role,
      provisioned_via: 'sso',
      is_default: true,
      ativo: true,
    },
    { onConflict: 'user_id,empresa_id' }
  );
}

async function logAttempt(args: {
  admin: Admin | null;
  providerId: string | null;
  email: string | null;
  success: boolean;
  errCode: string | null;
  errMsg: string | null;
  t0: number;
  ip?: string | null;
  ua?: string | null;
  appRedirect?: string | null;
  context?: Record<string, unknown>;
}) {
  const admin = args.admin ?? createClient(SUPABASE_URL, SERVICE_ROLE);
  try {
    const row: Record<string, unknown> = {
      provider_id: args.providerId,
      email: args.email,
      success: args.success,
      error_code: args.errCode,
      error_message: args.errMsg,
      duration_ms: Date.now() - args.t0,
      event_type: args.success ? 'login_succeeded' : 'login_failed',
      app_redirect: args.appRedirect ?? null,
      // A tabela não tem coluna de IP nem de navegador: vão no contexto.
      context: { ...args.context, ip_address: args.ip ?? null, user_agent: args.ua ?? null },
    };
    const { error } = await admin.from('sso_login_attempts').insert(row);
    if (error) log.warn('tentativa de SSO não registrada', { error_message: error.message });
  } catch {
    /* não propagar */
  }
}

function safeOrigin(req: Request, fallback?: string | null): string {
  if (fallback && /^https?:\/\//.test(fallback)) {
    try {
      const origem = new URL(fallback).origin;
      // O fallback vem de app_redirect (validado no sso-initiate) — revalidar
      // aqui garante que um valor forjado não vaza code/state nos 302.
      if (origemCorsPermitida(origem)) return origem;
    } catch {
      /* ignore */
    }
  }
  if (PUBLIC_APP_URL) {
    try {
      return new URL(PUBLIC_APP_URL).origin;
    } catch {
      /* ignore */
    }
  }
  // Referer/origin só contam se estiverem na allowlist CORS — qualquer
  // cliente pode forjar esses headers, então confiar neles cegamente seria
  // um open redirect que também vaza `code`/`state` nos retries de PKCE.
  const referer = req.headers.get('referer') || req.headers.get('origin');
  if (referer) {
    try {
      const origem = new URL(referer).origin;
      if (origemCorsPermitida(origem)) return origem;
    } catch {
      /* ignore */
    }
  }
  return new URL(req.url).origin;
}

function redirectErr(req: Request, code: string, appRedirect?: string | null) {
  const origin = safeOrigin(req, appRedirect);
  return Response.redirect(`${origin}/auth?sso_error=${code}`, 302);
}

async function safeJson(req: Request) {
  try {
    return await req.clone().json();
  } catch {
    return null;
  }
}

/**
 * Aplica o pipeline pós-autenticação (provisioning + vínculo + roles + audit).
 * Compartilhado entre OIDC callback e SAML finalize.
 */
/**
 * Normaliza valor de claim: trim, vazio vira null, valores idênticos ao email
 * são descartados (heurística para evitar fallback "name=email").
 */
function normalizeClaim(v: unknown, email: string): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (!s) return null;
  if (s.toLowerCase() === email.toLowerCase()) return null;
  return s;
}

/**
 * Normaliza telefone:
 *   - remove espaços, hífens, parênteses, pontos e demais separadores
 *   - mantém apenas dígitos e um '+' inicial opcional
 *   - retorna null se vazio após limpeza
 * Retorna { value, changed, raw } para que o caller possa auditar normalizações
 * que efetivamente alteraram o valor recebido do IdP.
 */
function normalizePhone(v: unknown): {
  value: string | null;
  changed: boolean;
  raw: string | null;
} {
  if (v === null || v === undefined) return { value: null, changed: false, raw: null };
  const raw = String(v);
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, changed: raw !== '', raw };
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) return { value: null, changed: true, raw };
  const value = (hasPlus ? '+' : '') + digits;
  return { value, changed: value !== raw, raw };
}

// buildProfileSyncDelta foi extraída para ./profile-sync-delta.ts
import { buildProfileSyncDelta } from './profile-sync-delta.ts';
import { corsHeadersPara, origemCorsPermitida } from '../_shared/cors.ts';
import { excedeuRateLimitAuth } from '../_shared/rate-limit-auth.ts';
import { createLogger } from '../_shared/observability.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';

// Discovery OIDC roda no caminho critico do login: 5 s (metade dos 10 s da
// validacao administrativa em sso-validate-config, que faz a MESMA chamada).
const OIDC_DISCOVERY_TIMEOUT_MS = 5000;
const log = createLogger('sso-callback');

async function applyPipeline(opts: {
  admin: Admin;
  provider: Record<string, unknown>;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  telefone?: string | null;
  groups: string[];
  existingUserId?: string | null; // SAML: já existe (broker criou); OIDC: descoberto/criado aqui
  allowJit: boolean;
  // true somente quando a identidade `sso:<providerId>` prova que o
  // usuário passou pelo IdP — sem ela, nenhum papel/vínculo é alterado
  provaDoIdp: boolean;
}): Promise<
  | {
      userId: string;
      role: string;
      matchedGroup: string | null;
      jitCreated: boolean;
    }
  | { error: string; details?: string }
> {
  const {
    admin,
    provider,
    email,
    fullName,
    avatarUrl,
    telefone,
    groups,
    existingUserId,
    allowJit,
    provaDoIdp,
  } = opts;
  const providerId = provider.id as string;
  const providerNome = provider.nome as string;
  const empresaId = (provider.empresa_id as string | null) ?? null;
  const defaultRole = (provider.default_role as string) || 'visualizador';
  const allowedDomains = (provider.allowed_domains as string[]) ?? [];

  // Domínio
  if (allowedDomains.length) {
    const dom = email.split('@')[1];
    if (!allowedDomains.includes(dom)) {
      return { error: 'domain_not_allowed', details: dom };
    }
  }

  // Normaliza claims recebidos (vazio/email → null)
  const incomingFullName = normalizeClaim(fullName, email);
  const incomingAvatarUrl = normalizeClaim(avatarUrl, email);
  const phoneNorm = normalizePhone(telefone);
  const incomingTelefoneRaw = normalizeClaim(phoneNorm.raw, email);
  const incomingTelefone = phoneNorm.value;

  // Audita quando a normalização alterou o valor original do IdP
  if (phoneNorm.changed && incomingTelefoneRaw) {
    try {
      await admin.from('audit_logs').insert({
        user_id: existingUserId,
        user_email: email,
        action: 'UPDATE',
        table_name: 'sso_phone_normalized',
        record_id: existingUserId,
        new_data: {
          provider_id: providerId,
          provider_nome: providerNome,
          provider_tipo: (provider.tipo as string) ?? null,
          raw: phoneNorm.raw,
          normalized: phoneNorm.value,
        },
        details: `Telefone SSO normalizado (${providerNome}): "${phoneNorm.raw}" → "${phoneNorm.value ?? '—'}"`,
      });
    } catch (err) {
      log.warn('[sso-callback] falha ao registrar audit_logs sso_phone_normalized:', {
        context: { args: [err instanceof Error ? err.message : String(err)] },
      });
    }
  }

  // Resolve usuário (SAML traz existingUserId; OIDC busca/cria)
  let userId: string | null = existingUserId ?? null;
  let jitCreated = false;
  let existingAuthUser: { user_metadata?: Record<string, unknown> | null } | null = null;

  if (!userId) {
    const found = await findUserByEmail(admin, email);
    if (found) {
      userId = found.id;
      existingAuthUser = found;
    } else if (allowJit) {
      const jitMeta: Record<string, unknown> = { sso_provider_id: providerId };
      if (incomingFullName) jitMeta.full_name = incomingFullName;
      if (incomingAvatarUrl) jitMeta.avatar_url = incomingAvatarUrl;
      if (incomingTelefone) jitMeta.phone = incomingTelefone;
      const created = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: jitMeta,
      });
      if (created.error || !created.data.user) {
        return { error: 'create_user_failed', details: created.error?.message };
      }
      userId = created.data.user.id;
      jitCreated = true;

      // Persiste avatar/telefone em profiles (handle_new_user só preenche full_name)
      const jitProfileUpdates: Record<string, string> = {};
      if (incomingFullName) jitProfileUpdates.full_name = incomingFullName;
      if (incomingAvatarUrl) jitProfileUpdates.avatar_url = incomingAvatarUrl;
      if (incomingTelefone) jitProfileUpdates.telefone = incomingTelefone;
      if (Object.keys(jitProfileUpdates).length > 0) {
        await admin.from('profiles').update(jitProfileUpdates).eq('id', userId);
      }
    } else {
      return { error: 'user_not_provisioned' };
    }
  } else {
    // SAML: usuário já existe (broker criou)
    const { data: u } = await admin.auth.admin.getUserById(userId);
    if (u?.user) {
      existingAuthUser = u.user;
      // Heurística JIT-via-SAML: usuário criado pelo broker SAML há < 60s
      const createdAtStr = (u.user as { created_at?: string }).created_at;
      if (createdAtStr) {
        const createdMs = Date.parse(createdAtStr);
        if (!Number.isNaN(createdMs) && Date.now() - createdMs < 60_000) {
          jitCreated = true;
        }
      }
    }
  }

  // Sincronização de perfil para usuários existentes (não-JIT)
  // Compara claims do IdP com profiles atuais e atualiza apenas o que mudou.
  if (userId && !jitCreated && existingAuthUser) {
    const { data: currentProfile } = await admin
      .from('profiles')
      .select('full_name, avatar_url, telefone')
      .eq('id', userId)
      .maybeSingle();

    const current = {
      full_name: (currentProfile?.full_name ?? null) as string | null,
      avatar_url: (currentProfile?.avatar_url ?? null) as string | null,
      telefone: (currentProfile?.telefone ?? null) as string | null,
    };
    const { changes, updates } = buildProfileSyncDelta(current, {
      full_name: incomingFullName,
      avatar_url: incomingAvatarUrl,
      telefone: incomingTelefone,
    });

    const meta = (existingAuthUser.user_metadata || {}) as Record<string, unknown>;
    const metaProviderId = meta.sso_provider_id as string | undefined;
    const needsMetaSync = metaProviderId !== providerId || Object.keys(updates).length > 0;

    if (needsMetaSync) {
      const newMeta: Record<string, unknown> = { ...meta, sso_provider_id: providerId };
      if (updates.full_name) newMeta.full_name = updates.full_name;
      if (updates.avatar_url) newMeta.avatar_url = updates.avatar_url;
      if (updates.telefone) newMeta.phone = updates.telefone;
      await admin.auth.admin.updateUserById(userId, { user_metadata: newMeta });
    }
    if (Object.keys(updates).length > 0) {
      await admin.from('profiles').update(updates).eq('id', userId);

      // Trilha de auditoria — só quando houve alteração real
      try {
        // Ordem canônica para depuração rápida (sempre na mesma sequência).
        const FIELD_ORDER = ['full_name', 'avatar_url', 'telefone'] as const;
        const fieldsChanged = FIELD_ORDER.filter((f) => f in changes);

        // Detalhe estruturado por atributo: [{ field, old, new }]
        const changesDetail = fieldsChanged.map((f) => ({
          field: f,
          old: changes[f].from,
          new: changes[f].to,
        }));

        // old_data / new_data espelham apenas os campos alterados,
        // facilitando comparação direta no painel de auditoria.
        const oldDataPerField: Record<string, unknown> = {};
        const newDataPerField: Record<string, unknown> = {};
        for (const f of fieldsChanged) {
          oldDataPerField[f] = changes[f].from;
          newDataPerField[f] = changes[f].to;
        }

        await admin.from('audit_logs').insert({
          user_id: userId,
          user_email: email,
          action: 'UPDATE',
          table_name: 'sso_profile_sync',
          record_id: userId,
          old_data: oldDataPerField,
          new_data: {
            provider_id: providerId,
            provider_nome: providerNome,
            provider_tipo: (provider.tipo as string) ?? null,
            fields_changed: fieldsChanged,
            changes_detail: changesDetail,
            // mantém compatibilidade retroativa com consumidores antigos
            changes,
            ...newDataPerField,
          },
          details: `Sincronização SSO (${providerNome}): ${fieldsChanged.length} campo(s) atualizado(s) — ${fieldsChanged.join(', ')}`,
        });
      } catch (err) {
        log.warn('[sso-callback] falha ao registrar audit_logs sso_profile_sync:', {
          context: { args: [err instanceof Error ? err.message : String(err)] },
        });
      }
    }
  }

  // Role mapping
  let role = defaultRole;
  let matchedGroup: string | null = null;
  if (provaDoIdp && groups.length) {
    const { data: maps } = await admin
      .from('sso_role_mappings')
      .select('idp_group, app_role')
      .eq('provider_id', providerId)
      .order('ordem');
    const match = maps?.find((m: { idp_group: string }) => groups.includes(m.idp_group));
    if (match) {
      role = match.app_role;
      matchedGroup = match.idp_group;
    }
  }

  // Sincroniza grupos do IdP em sso_user_groups (independente do JIT).
  // Permite refletir alterações de grupo no IdP a cada login.
  // Sem prova do IdP os grupos podem ser forjados — não sincroniza.
  if (provaDoIdp)
    try {
      const normalizedGroups = Array.from(
        new Set((groups ?? []).map((g) => String(g).trim()).filter(Boolean))
      ).sort();
      const { data: existingGroupsRow } = await admin
        .from('sso_user_groups')
        .select('groups, matched_group, matched_role')
        .eq('user_id', userId)
        .eq('provider_id', providerId)
        .maybeSingle();

      const prevGroups: string[] = Array.isArray(existingGroupsRow?.groups)
        ? [...existingGroupsRow!.groups].map(String).sort()
        : [];
      const added = normalizedGroups.filter((g) => !prevGroups.includes(g));
      const removed = prevGroups.filter((g) => !normalizedGroups.includes(g));
      const groupsChanged = added.length > 0 || removed.length > 0;
      const roleChanged =
        (existingGroupsRow?.matched_role ?? null) !== role ||
        (existingGroupsRow?.matched_group ?? null) !== matchedGroup;

      await admin.from('sso_user_groups').upsert(
        {
          user_id: userId,
          provider_id: providerId,
          groups: normalizedGroups,
          // group_name é NOT NULL sem default; sem ele o upsert falhava em silêncio.
          group_name: matchedGroup ?? normalizedGroups[0] ?? '',
          matched_group: matchedGroup,
          matched_role: role,
          last_synced_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,provider_id' }
      );

      if (groupsChanged || roleChanged) {
        await admin.from('audit_logs').insert({
          user_id: userId,
          user_email: email,
          action: existingGroupsRow ? 'UPDATE' : 'INSERT',
          table_name: 'sso_user_groups',
          record_id: userId,
          old_data: {
            groups: prevGroups,
            matched_group: existingGroupsRow?.matched_group ?? null,
            matched_role: existingGroupsRow?.matched_role ?? null,
          },
          new_data: {
            provider_id: providerId,
            provider_nome: providerNome,
            provider_tipo: (provider.tipo as string) ?? null,
            groups: normalizedGroups,
            added,
            removed,
            matched_group: matchedGroup,
            matched_role: role,
          },
          details: `Sync de grupos SSO (${providerNome}): +${added.length} / -${removed.length}`,
        });
      }
    } catch (err) {
      log.warn('[sso-callback] falha ao sincronizar sso_user_groups:', {
        context: { args: [err instanceof Error ? err.message : String(err)] },
      });
    }

  // Vínculo em user_empresas (com default exclusivo)
  if (empresaId) {
    if (provaDoIdp) {
      await vincularEmpresaComoPadrao(admin, userId!, empresaId, role);
    } else {
      // Sem prova do IdP: nenhum papel é reescrito — o vínculo ativo
      // (que já autorizou o caminho) fornece o papel de retorno.
      const { data: vinc } = await admin
        .from('user_empresas')
        .select('role')
        .eq('user_id', userId)
        .eq('empresa_id', empresaId)
        .eq('ativo', true)
        .limit(1)
        .maybeSingle();
      if (vinc?.role) role = vinc.role as string;
    }
  }

  // Compat user_roles global — só com prova do IdP; no caminho de
  // vínculo pré-existente o papel gravado não é sobrescrito.
  if (provaDoIdp) {
    await admin
      .from('user_roles')
      .upsert({ user_id: userId, role }, { onConflict: 'user_id,role' });
  }

  // Audit — trilha estruturada
  const providerTipo = (provider.tipo as string) ?? null;
  if (jitCreated) {
    // OIDC: createUser rodou aqui; SAML: broker criou nos últimos 60s.
    // Em ambos os casos, gravamos um evento dedicado e filtrável.
    const isOidc = providerTipo === 'oidc';
    const via = isOidc ? 'oidc-jit' : 'saml-broker-jit';
    try {
      await admin.from('audit_logs').insert({
        user_id: userId,
        user_email: email,
        action: 'INSERT',
        table_name: 'sso_jit_provisioning',
        record_id: userId,
        new_data: {
          provider_id: providerId,
          provider_nome: providerNome,
          provider_tipo: providerTipo,
          empresa_id: empresaId,
          role,
          default_role: defaultRole,
          matched_group: matchedGroup,
          groups_received: groups,
          full_name: fullName,
          via,
        },
        details: `JIT via ${providerNome}: role=${role}${
          matchedGroup ? ` (grupo ${matchedGroup})` : ' (default)'
        }`,
      });
    } catch (err) {
      log.warn('[sso-callback] falha ao registrar audit_logs sso_jit_provisioning:', {
        context: { args: [err instanceof Error ? err.message : String(err)] },
      });
    }
  } else if (matchedGroup) {
    try {
      await admin.from('audit_logs').insert({
        user_id: userId,
        user_email: email,
        action: 'UPDATE',
        table_name: 'user_roles',
        record_id: userId,
        new_data: { role, matched_group: matchedGroup, provider_id: providerId },
        details: `SSO role mapping aplicado (${providerNome}): ${matchedGroup} → ${role}`,
      });
    } catch (err) {
      log.warn('[sso-callback] falha ao registrar audit_logs user_roles:', {
        context: { args: [err instanceof Error ? err.message : String(err)] },
      });
    }
  }

  return { userId: userId!, role, matchedGroup, jitCreated };
}

/* =============================================================================
 * Branch: SAML finalize
 * Frontend chama POST sso-callback com { kind:'saml-finalize', provider_id }
 * + Authorization: Bearer <jwt do usuário recém autenticado pelo broker SAML>.
 * Aplica o mesmo pipeline para criar/atualizar vínculo, role, audit.
 * ============================================================================= */
async function handleSamlFinalize(
  req: Request,
  headers: Record<string, string>
): Promise<Response> {
  const t0 = Date.now();
  const ip = getClientIp(req);
  const ua = req.headers.get('user-agent');
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResp({ error: 'unauthorized' }, 401, headers);
  }
  const token = authHeader.slice('Bearer '.length);

  // Valida JWT
  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claimsResp, error: claimsErr } = await userClient.auth.getClaims(token);
  if (claimsErr || !claimsResp?.claims) {
    return jsonResp({ error: 'invalid_token' }, 401, headers);
  }
  const userId = claimsResp.claims.sub as string;

  // E-167: contrato em Zod; falha é o 422 canônico (o app só registra o erro).
  const corpo = validatePayload(SamlFinalizeSchema, await safeJson(req), 'sso-callback', req);
  if (!corpo.success) return corpo.response;
  const providerId = corpo.data.provider_id;

  // Busca provider
  const { data: provider } = await admin
    .from('sso_providers')
    .select('*')
    .eq('id', providerId)
    .eq('tipo', 'saml')
    .maybeSingle();
  if (!provider) {
    await logAttempt({
      admin,
      providerId,
      email: null,
      success: false,
      errCode: 'provider_missing',
      errMsg: null,
      t0,
      ip,
      ua,
    });
    return jsonResp({ error: 'provider_missing' }, 404, headers);
  }

  // Busca o user completo (precisamos de email + identities + app_metadata.groups)
  const { data: u } = await admin.auth.admin.getUserById(userId);
  if (!u?.user || !u.user.email) {
    await logAttempt({
      admin,
      providerId,
      email: null,
      success: false,
      errCode: 'user_not_found',
      errMsg: null,
      t0,
      ip,
      ua,
    });
    return jsonResp({ error: 'user_not_found' }, 404, headers);
  }
  const email = u.user.email.toLowerCase();

  // Prova de origem: só pode finalizar vínculo quem chegou pelo broker SSO
  // deste provider (identities SAML carregam provider `sso:<uuid>` —
  // IsForSSOProvider do GoTrue) ou quem já estava vinculado antes
  // (sso_provider_id gravado num finalize anterior) — sem isso, um JWT
  // qualquer ganharia vínculo na empresa via provider_id.
  const identities = (u.user.identities ?? []) as Array<{
    provider?: string;
    identity_data?: Record<string, unknown>;
    last_sign_in_at?: string;
  }>;
  const idSso = identities.find((i) => i.provider === `sso:${providerId}`);
  const viaBroker = !!idSso;
  // A identidade sso: permanece no usuário após o primeiro login SAML —
  // sozinha prova só vínculo histórico. O finalize legítimo acontece
  // segundos após a assertion, então exige last_sign_in_at recente na
  // identidade (imutável: gravado pelo GoTrue a cada login do broker).
  // Sem isso, um usuário poderia forjar `groups` em user_metadata via
  // auth.updateUser e chamar saml-finalize diretamente dias depois.
  const SSO_FINALIZE_JANELA_MS = 10 * 60 * 1000;
  const ssoRecente =
    !!idSso?.last_sign_in_at &&
    Date.now() - Date.parse(idSso.last_sign_in_at) < SSO_FINALIZE_JANELA_MS;
  const provaDoIdp = viaBroker && ssoRecente;
  // Alternativa ao broker sem usar user_metadata (campo editável pelo
  // próprio usuário via auth.updateUser — não serve como prova):
  // vínculo ativo pré-existente em user_empresas para a empresa do
  // provider, estado que só o servidor controla.
  let jaVinculado = false;
  const empresaProvider = (provider.empresa_id as string | null) ?? null;
  if (!viaBroker && empresaProvider) {
    const { data: vinc } = await admin
      .from('user_empresas')
      .select('id')
      .eq('user_id', u.user.id)
      .eq('empresa_id', empresaProvider)
      .eq('ativo', true)
      .limit(1)
      .maybeSingle();
    jaVinculado = !!vinc;
  }
  if (!viaBroker && !jaVinculado) {
    await logAttempt({
      admin,
      providerId,
      email,
      success: false,
      errCode: 'sso_identity_mismatch',
      errMsg: null,
      t0,
      ip,
      ua,
    });
    return jsonResp({ error: 'sso_identity_mismatch' }, 403, headers);
  }

  const cm = (provider.claim_mapping || {}) as Record<string, unknown>;

  // Em SAML pelo broker do Supabase, claims chegam em user_metadata e
  // app_metadata. identity_data da identidade sso: é imutável (gravado
  // pelo GoTrue a partir da assertion) — quando presente, tem precedência
  // sobre os metadados, que o próprio usuário pode editar.
  const identityData = (idSso?.identity_data ?? {}) as Record<string, unknown>;
  const meta = (u.user.user_metadata || {}) as Record<string, unknown>;
  const appMeta = (u.user.app_metadata || {}) as Record<string, unknown>;
  const sources = [identityData, meta, appMeta];

  const fullName = resolveClaim(sources, cm, 'full_name', ['name', 'full_name']) || email;
  const avatarUrl = resolveClaim(sources, cm, 'avatar_url', [
    'picture',
    'avatar_url',
    'photoUrl',
    'photo_url',
  ]);
  const telefone = resolveClaim(sources, cm, 'telefone', [
    'phone_number',
    'phoneNumber',
    'phone',
    'mobile',
    'mobilePhone',
  ]);
  // Grupos só valem como prova num finalize recém-autenticado pelo
  // broker (provaDoIdp) — com a identidade sso: antiga, user_metadata
  // continua editável pelo próprio usuário e forjaria papel.
  const groups = provaDoIdp ? resolveClaimArray(sources, cm, 'groups', ['groups']) : [];

  const result = await applyPipeline({
    admin,
    provider,
    email,
    fullName,
    avatarUrl,
    telefone,
    groups,
    existingUserId: userId, // SAML: usuário já existe (broker criou)
    allowJit: false,
    provaDoIdp,
  });

  if ('error' in result) {
    await logAttempt({
      admin,
      providerId,
      email,
      success: false,
      errCode: result.error,
      errMsg: result.details ?? null,
      t0,
      ip,
      ua,
    });
    return jsonResp({ error: result.error, details: result.details }, 400, headers);
  }

  await logAttempt({
    admin,
    providerId,
    email,
    success: true,
    errCode: null,
    errMsg: 'saml_finalized',
    t0,
    ip,
    ua,
  });

  return jsonResp(
    {
      ok: true,
      role: result.role,
      matched_group: result.matchedGroup,
      empresa_id: provider.empresa_id ?? null,
    },
    200,
    headers
  );
}

function jsonResp(data: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

/* =============================================================================
 * Handler principal
 * ============================================================================= */
Deno.serve(
  withEdgeObservability('sso-callback', async (req) => {
    const _t0 = Date.now();
    try {
      const corsHeaders = corsHeadersPara(req);
      if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

      // callback de SSO: limite por IP antes de consultar state/IdP.
      const excedido = await excedeuRateLimitAuth(
        createClient(SUPABASE_URL, SERVICE_ROLE),
        req,
        corsHeaders,
        { endpoint: 'sso-callback', limit: 60 }
      );
      if (excedido) return excedido;

      // Roteia POST com body { kind: 'saml-finalize' } para o branch SAML
      if (req.method === 'POST') {
        const peek = await safeJson(req);
        if (peek && (peek.kind === 'saml-finalize' || peek.kind === 'saml_finalize')) {
          // restitui body para o handler
          const reused = new Request(req.url, {
            method: 'POST',
            headers: req.headers,
            body: JSON.stringify(peek),
          });
          return handleSamlFinalize(reused, corsHeaders);
        }
      }

      // ============= OIDC callback (GET com code/state vindo do IdP) =============
      const t0 = Date.now();
      const ip = getClientIp(req);
      const ua = req.headers.get('user-agent');
      const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

      const url = new URL(req.url);
      // O SPA reenvia code/state/verifier por POST form-urlencoded — o
      // verifier não pode ir na URL (fica em history e logs de acesso).
      const formData = (req.headers.get('content-type') || '').includes(
        'application/x-www-form-urlencoded'
      )
        ? await req.formData()
        : null;
      const bodyJson = formData ? null : await safeJson(req);
      const param = (k: string): string | null => {
        const v = url.searchParams.get(k) || formData?.get(k);
        if (v) return v as string;
        const bv = bodyJson?.[k];
        return typeof bv === 'string' ? bv : null;
      };
      // E-167: code/state em Zod. Falha mantém o redirect de antes.
      const oidc = OidcCallbackSchema.safeParse({
        code: param('code'),
        state: param('state'),
        verifier: param('verifier'),
      });

      if (!oidc.success) {
        await logAttempt({
          admin,
          providerId: null,
          email: null,
          success: false,
          errCode: 'missing_code_or_state',
          errMsg: null,
          t0,
          ip,
          ua,
        });
        return redirectErr(req, 'missing_code_or_state');
      }
      const { code, state, verifier } = oidc.data;

      let appRedirect: string | null = null;

      try {
        const { data: attempt } = await admin
          .from('sso_login_attempts')
          .select('*')
          .eq('state', state)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        appRedirect = attempt?.app_redirect ?? null;

        if (!attempt || (attempt.expires_at && new Date(attempt.expires_at) < new Date())) {
          await logAttempt({
            admin,
            providerId: attempt?.provider_id ?? null,
            email: null,
            success: false,
            errCode: 'state_invalid_or_expired',
            errMsg: null,
            t0,
            ip,
            ua,
            appRedirect,
          });
          return redirectErr(req, 'state_invalid_or_expired', appRedirect);
        }
        if (attempt.code_verifier_hash) {
          // PKCE registrado no initiate é obrigatório: aceitar a ausência do
          // verifier seria um downgrade — o atacante omitiria o parâmetro e
          // pularia a checagem inteira.
          if (!verifier) {
            await logAttempt({
              admin,
              providerId: attempt.provider_id,
              email: null,
              success: false,
              errCode: 'pkce_verifier_missing',
              errMsg: null,
              t0,
              ip,
              ua,
              appRedirect,
            });
            // O redirect do IdP chega só com code+state — o verifier ficou no
            // sessionStorage do SPA (pkce:<state>). Devolve os parâmetros para
            // /auth reenviar a chamada completa; sem isso o login OIDC sempre
            // morre aqui.
            const retry = new URL(`${safeOrigin(req, appRedirect)}/auth`);
            retry.searchParams.set('sso_error', 'pkce_verifier_missing');
            retry.searchParams.set('sso_code', code);
            retry.searchParams.set('sso_state', state);
            return Response.redirect(retry.toString(), 302);
          }
          const h = await sha256(verifier);
          if (h !== attempt.code_verifier_hash) {
            await logAttempt({
              admin,
              providerId: attempt.provider_id,
              email: null,
              success: false,
              errCode: 'pkce_mismatch',
              errMsg: null,
              t0,
              ip,
              ua,
              appRedirect,
            });
            return redirectErr(req, 'pkce_mismatch', appRedirect);
          }
        }

        const { data: provider } = await admin
          .from('sso_providers')
          .select('*')
          .eq('id', attempt.provider_id)
          .maybeSingle();
        if (!provider) {
          await logAttempt({
            admin,
            providerId: attempt.provider_id,
            email: null,
            success: false,
            errCode: 'provider_missing',
            errMsg: null,
            t0,
            ip,
            ua,
            appRedirect,
          });
          return redirectErr(req, 'provider_missing', appRedirect);
        }

        // Discovery
        let tokenEndpoint = provider.token_endpoint;
        let userinfoEndpoint = provider.userinfo_endpoint;
        if ((!tokenEndpoint || !userinfoEndpoint) && provider.discovery_url) {
          const { text: metaText } = await fetchComTimeout(
            provider.discovery_url,
            {},
            OIDC_DISCOVERY_TIMEOUT_MS
          );
          const meta = JSON.parse(metaText);
          tokenEndpoint ??= meta.token_endpoint;
          userinfoEndpoint ??= meta.userinfo_endpoint;
        }

        const clientSecret = provider.client_secret_ref
          ? Deno.env.get(provider.client_secret_ref)
          : null;

        // Exchange code → tokens
        const callback = `${SUPABASE_URL}/functions/v1/sso-callback`;
        const body = new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: callback,
          client_id: provider.client_id || '',
          ...(clientSecret ? { client_secret: clientSecret } : {}),
          ...(verifier ? { code_verifier: verifier } : {}),
        });
        const tokRes = await fetch(tokenEndpoint!, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body,
        });
        if (!tokRes.ok) {
          await logAttempt({
            admin,
            providerId: provider.id,
            email: null,
            success: false,
            errCode: 'token_exchange_failed',
            errMsg: await tokRes.text(),
            t0,
            ip,
            ua,
            appRedirect,
          });
          return redirectErr(req, 'token_exchange_failed', appRedirect);
        }
        const tokens = await tokRes.json();

        // Consome o attempt só depois da troca bem-sucedida: o `code` fica
        // queimado no IdP (uso único), então expirar a linha aqui impede
        // replay e ainda permite retentar o callback quando o provedor
        // falhou de forma transitória (503, timeout) antes da troca.
        await admin
          .from('sso_login_attempts')
          .update({ expires_at: new Date().toISOString() })
          .eq('id', attempt.id);

        let claims: Record<string, unknown> = {};
        if (tokens.id_token) {
          try {
            claims = decodeJwtPayload(tokens.id_token);
          } catch {
            /* ignore */
          }
        }
        if (!claims.email && tokens.access_token && userinfoEndpoint) {
          const ui = await fetch(userinfoEndpoint, {
            headers: { Authorization: `Bearer ${tokens.access_token}` },
          });
          if (ui.ok) claims = { ...claims, ...(await ui.json()) };
        }

        const cm = (provider.claim_mapping || {}) as Record<string, unknown>;
        const sources = [claims];
        const email = (resolveClaim(sources, cm, 'email', ['email']) || '').toLowerCase();
        const fullName = resolveClaim(sources, cm, 'full_name', ['name', 'full_name']) || email;
        const avatarUrl = resolveClaim(sources, cm, 'avatar_url', [
          'picture',
          'avatar_url',
          'photoUrl',
          'photo_url',
        ]);
        const telefone = resolveClaim(sources, cm, 'telefone', [
          'phone_number',
          'phoneNumber',
          'phone',
          'mobile',
          'mobilePhone',
        ]);
        const groups = resolveClaimArray(sources, cm, 'groups', ['groups']);

        if (!email) {
          await logAttempt({
            admin,
            providerId: provider.id,
            email: null,
            success: false,
            errCode: 'no_email_claim',
            errMsg: null,
            t0,
            ip,
            ua,
            appRedirect,
          });
          return redirectErr(req, 'no_email_claim', appRedirect);
        }

        const result = await applyPipeline({
          admin,
          provider,
          email,
          fullName,
          avatarUrl,
          telefone,
          groups,
          existingUserId: null,
          allowJit: !!provider.auto_provision_users,
          // OIDC: a troca de código bem-sucedida já é a prova do IdP
          provaDoIdp: true,
        });

        if ('error' in result) {
          await logAttempt({
            admin,
            providerId: provider.id,
            email,
            success: false,
            errCode: result.error,
            errMsg: result.details ?? null,
            t0,
            ip,
            ua,
            appRedirect,
          });
          return redirectErr(req, result.error, appRedirect);
        }

        const providerNome = (provider.nome as string) ?? '';
        const providerTipo = (provider.tipo as string) ?? null;
        const defaultRole = (provider.default_role as string) || 'visualizador';
        const roleOrigin = result.matchedGroup ? 'group_mapped' : 'default';
        const via = providerTipo === 'oidc' ? 'oidc-jit' : 'saml-broker-jit';
        const magicLinkContext = {
          provider_nome: providerNome,
          provider_tipo: providerTipo,
          matched_group: result.matchedGroup,
          role_resolved: result.role,
          default_role: defaultRole,
          role_origin: roleOrigin,
          groups_received: groups,
          via,
          jit_created: result.jitCreated,
          empresa_id: (provider.empresa_id as string | null) ?? null,
        };

        await logAttempt({
          admin,
          providerId: provider.id,
          email,
          success: true,
          errCode: null,
          errMsg: result.jitCreated ? 'jit_provisioned' : null,
          t0,
          ip,
          ua,
          appRedirect,
          context: magicLinkContext,
        });

        // Trilha dedicada: magic link → provider → grupo → role (existe em todo login)
        try {
          await admin.from('audit_logs').insert({
            user_id: result.userId,
            user_email: email,
            action: 'LOGIN',
            table_name: 'sso_magic_link_issued',
            record_id: result.userId,
            new_data: {
              provider_id: provider.id,
              provider_nome: providerNome,
              provider_tipo: providerTipo,
              matched_group: result.matchedGroup,
              role: result.role,
              default_role: defaultRole,
              role_origin: roleOrigin,
              groups_received: groups,
              via,
              jit_created: result.jitCreated,
              app_redirect: appRedirect ?? null,
            },
            details: `Magic link emitido via ${providerNome} → role=${result.role} (${
              roleOrigin === 'group_mapped' ? `grupo ${result.matchedGroup}` : 'default'
            })`,
          });
        } catch (err) {
          log.warn('[sso-callback] falha ao registrar audit_logs sso_magic_link_issued:', {
            context: { args: [err instanceof Error ? err.message : String(err)] },
          });
        }

        // Magic link e redirect para o app
        // app_redirect já foi validado no sso-initiate; aqui basta reconferir
        // a origem na allowlist e preservar a rota completa (ex.: /tributario).
        let redirectTo = safeOrigin(req, null);
        if (appRedirect && /^https?:\/\//.test(appRedirect)) {
          try {
            const origemRedirect = new URL(appRedirect).origin;
            // mesmo predicado do sso-initiate: ALLOWED_ORIGINS + APP_BASE_URL,
            // para não descartar destinos que o início do fluxo já autorizou
            if (
              origemCorsPermitida(origemRedirect) ||
              (PUBLIC_APP_URL && origemRedirect === new URL(PUBLIC_APP_URL).origin)
            )
              redirectTo = appRedirect;
          } catch {
            /* origem inválida → mantém fallback */
          }
        }
        const link = await admin.auth.admin.generateLink({
          type: 'magiclink',
          email,
          options: { redirectTo },
        });
        if (link.error || !link.data.properties?.action_link) {
          return redirectErr(req, 'magiclink_failed', appRedirect);
        }
        return Response.redirect(link.data.properties.action_link, 302);
      } catch (e) {
        await logAttempt({
          admin,
          providerId: null,
          email: null,
          success: false,
          errCode: 'unexpected',
          errMsg: e instanceof Error ? e.message : String(e),
          t0,
          ip,
          ua,
          appRedirect,
        });
        return redirectErr(req, 'unexpected', appRedirect);
      }
    } finally {
      log.info('request', { duration_ms: Date.now() - _t0 });
      await log.flush();
    }
  })
);
