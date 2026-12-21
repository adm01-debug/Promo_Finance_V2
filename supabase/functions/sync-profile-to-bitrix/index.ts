import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { validateContract } from '../_shared/contract-validator.ts';
import { VALIDATION_ERROR_CODE } from '../_shared/contract-response.ts';
import { z } from 'npm:zod@3.23.8';
import { corsHeaders, corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability, segundoPlano } from '../_shared/edge-observability.ts';

/**
 * Substituto nativo do espelho de perfil no Bitrix24 (mantem a URL legada
 * para nao quebrar o app publicado). Persiste telefone normalizado, avatar e
 * nome em `public.profiles` e registra a alteracao em `audit_logs`.
 */
const log = createLogger('sync-profile-to-bitrix');

const _SyncProfileSchema = z
  .object({
    full_name: z.string().optional(),
    avatar_url: z.string().url().nullable().optional(),
    telefone: z.string().nullable().optional(),
  })
  .passthrough();

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

interface SyncBody {
  full_name?: string;
  avatar_url?: string | null;
  telefone?: string | null;
}

function jsonResp(data: unknown, status = 200, headers: Record<string, string> = corsHeaders) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

/** Limpa telefone removendo espa?os e separadores comuns, preservando + inicial. */
function normalizePhone(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const raw = String(v).trim();
  if (!raw) return null;
  const hasPlus = raw.startsWith('+');
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;
  return (hasPlus ? '+' : '') + digits;
}

Deno.serve(
  withEdgeObservability('sync-profile-to-bitrix', async (req) => {
    const _t0 = Date.now();
    try {
      const cors = corsHeadersPara(req);
      const res = (a: unknown, b = 200) => jsonResp(a, b, cors);

      if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
      if (req.method !== 'POST') return res({ error: 'method_not_allowed' }, 405);

      // Autentica??o: precisamos do user logado
      const authHeader = req.headers.get('Authorization') ?? '';
      if (!authHeader.startsWith('Bearer ')) return res({ error: 'unauthorized' }, 401);

      const userClient = createClient(SUPABASE_URL, ANON_KEY, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userData, error: userErr } = await userClient.auth.getUser();
      if (userErr || !userData?.user) return res({ error: 'unauthorized' }, 401);
      const user = userData.user;

      // Body
      let body: SyncBody;
      try {
        const _raw = await req.json();
        const _v = await validateContract<SyncBody>
          (_SyncProfileSchema as unknown as z.ZodSchema<SyncBody>, _raw, req);
        if (!_v.success) return _v.response;
        body = _v.data as unknown as SyncBody;
      } catch {
        return res(
          {
            code: VALIDATION_ERROR_CODE,
            message: 'JSON malformado',
            fields: [{ path: '$', message: 'JSON malformado', code: 'invalid_json' }],
          },
          422
        );
      }

      const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

      // Carrega valores atuais do profile como fallback (caso o cliente envie s? um dos campos)
      const { data: profile, error: profileErr } = await admin
        .from('profiles')
        .select('email, avatar_url, telefone, full_name')
        .eq('id', user.id)
        .maybeSingle();
      if (profileErr) {
        log.error('[sync-profile-to-bitrix] leitura do perfil falhou:', {
          error_message: mensagemErro(profileErr),
        });
        return res({ ok: false, error: 'profile_read_failed' }, 500);
      }

      const email = String(profile?.email || user.email || '').toLowerCase();
      if (!email) return res({ error: 'profile_email_missing' }, 404);

      const avatarUrl =
        body.avatar_url !== undefined ? body.avatar_url : (profile?.avatar_url ?? null);
      const telefoneNorm = normalizePhone(
        body.telefone !== undefined ? body.telefone : profile?.telefone
      );

      if (!avatarUrl && !telefoneNorm) {
        return res({ ok: true, skipped: true, reason: 'nothing_to_sync' });
      }

      const patch: Record<string, unknown> = { telefone: telefoneNorm, avatar_url: avatarUrl };
      if (body.full_name !== undefined) patch.full_name = body.full_name.trim() || null;
      const savedFields = Object.keys(patch);

      try {
        const { error: updateErr } = await admin.from('profiles').update(patch).eq('id', user.id);
        if (updateErr) throw updateErr;

        const { error: auditError } = await admin.from('audit_logs').insert({
          user_id: user.id,
          user_email: email,
          action: 'UPDATE',
          table_name: 'profiles',
          record_id: user.id,
          new_data: {
            saved_fields: savedFields,
            avatar_url: avatarUrl ?? null,
            telefone: telefoneNorm ?? null,
          },
          details: 'Sincroniza??o nativa do perfil (telefone/avatar)',
        });
        if (auditError) {
          log.error('[sync-profile-to-bitrix] audit insert falhou:', {
            error_message: mensagemErro(auditError),
          });
        }

        return res({
          ok: true,
          saved_fields: savedFields,
          profile: {
            avatar_url: avatarUrl ?? null,
            telefone: telefoneNorm ?? null,
            full_name: body.full_name !== undefined ? patch.full_name : (profile?.full_name ?? null),
          },
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        log.error('[sync-profile-to-bitrix] error', {
          error_message: mensagemErro(msg),
          context: contextoErro(msg),
        });
        // Best-effort: estamos no catch ? se o Supabase tamb?m falhar aqui,
        // o insert n?o pode derrubar a resposta de erro ao cliente.
        try {
          const { error: auditError } = await admin.from('audit_logs').insert({
            user_id: user.id,
            user_email: email,
            action: 'UPDATE',
            table_name: 'profiles',
            record_id: user.id,
            new_data: { error: msg },
            details: 'Falha ao salvar o perfil',
          });
          if (auditError) {
            log.error('[sync-profile-to-bitrix] audit insert falhou:', {
              error_message: mensagemErro(auditError),
            });
          }
        } catch (auditErr) {
          log.error('[sync-profile-to-bitrix] audit insert falhou:', {
            error_message: mensagemErro(auditErr),
          });
        }
        return res(
          { ok: false, error: 'sync_failed', details: 'Falha ao salvar o perfil' },
          500
        );
      }
    } finally {
      log.info('request', { duration_ms: Date.now() - _t0 });
      await segundoPlano(log.flush());
    }
  })
);