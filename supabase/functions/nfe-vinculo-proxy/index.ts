// Edge Function proxy autenticado para RPCs nfe_* (SECURITY DEFINER).
// Frontend não chama mais RPCs diretamente: valida JWT e usa service_role.
// Auditoria: logs estruturados + persistência em audit_logs por chamada.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { auditedRpc, beginAudit, finalizeAudit, withCorrelation } from '../_shared/proxy-audit.ts';
import { VALIDATION_ERROR_CODE, normalizeValidationFields } from '../_shared/contract-response.ts';
import { NfeVinculoProxySchema, validatePayload } from '../_shared/validation.ts';
import type { z } from '../_shared/zod.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';

type Action = z.infer<typeof NfeVinculoProxySchema>;

export interface HandlerDeps {
  verifyJwt: (token: string) => Promise<{ userId: string | null }>;
  admin: Pick<SupabaseClient, 'rpc' | 'from'>;
}

export function createHandler(deps: HandlerDeps) {
  return async (req: Request): Promise<Response> => {
    const corsHeaders = corsHeadersPara(req);

    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

    const ctx = beginAudit('nfe-vinculo-proxy', req);
    const json = (status: number, body: unknown, extra: Record<string, unknown> = {}) => {
      finalizeAudit(ctx, status, extra);
      return new Response(JSON.stringify(body), {
        status,
        headers: withCorrelation(ctx, { ...corsHeaders, 'Content-Type': 'application/json' }),
      });
    };

    if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      ctx.logger.warn('missing bearer token');
      return json(401, { error: 'Unauthorized' }, { reason: 'missing_token' });
    }

    const { userId } = await deps.verifyJwt(authHeader.replace('Bearer ', ''));
    if (!userId) {
      ctx.logger.warn('invalid jwt');
      return json(401, { error: 'Unauthorized' }, { reason: 'invalid_jwt' });
    }
    ctx.userId = userId;

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return json(
        422,
        {
          code: VALIDATION_ERROR_CODE,
          message: 'JSON malformado',
          fields: [{ path: '$', message: 'JSON malformado', code: 'invalid_json' }],
        },
        { reason: 'invalid_json' }
      );
    }

    const parsed = validatePayload(NfeVinculoProxySchema, raw, 'nfe-vinculo-proxy');
    if (!parsed.success) {
      // 422 com o envelope `{code, message, fields}`, igual às outras 38
      // funções. Aqui não dá para usar `createValidationErrorResponse`: ela
      // monta a própria `Response` e perderia o header de correlação e o
      // `finalizeAudit` que o `json()` local aplica — por isso o corpo é
      // montado com os mesmos helpers e devolvido pelo caminho auditado.
      return json(
        422,
        {
          code: VALIDATION_ERROR_CODE,
          message: 'Payload inválido',
          fields: normalizeValidationFields(parsed.details),
        },
        { reason: 'schema_violation' }
      );
    }
    const payload: Action = parsed.data;

    try {
      switch (payload.action) {
        case 'suggest': {
          const data = await auditedRpc(
            ctx,
            deps.admin,
            'nfe_suggest_contas_pagar',
            {
              p_nfe_id: payload.nfeId,
            },
            'suggest'
          );
          return json(200, { data }, { action: 'suggest' });
        }
        case 'link': {
          const data = await auditedRpc(
            ctx,
            deps.admin,
            'nfe_link_conta_pagar',
            {
              p_nfe_id: payload.nfeId,
              p_conta_pagar_id: payload.contaPagarId,
            },
            'link'
          );
          return json(200, { data }, { action: 'link' });
        }

        case 'unlink': {
          const data = await auditedRpc(
            ctx,
            deps.admin,
            'nfe_unlink_conta_pagar',
            {
              p_nfe_id: payload.nfeId,
            },
            'unlink'
          );
          return json(200, { data }, { action: 'unlink' });
        }
        case 'create_from_nfe': {
          const data = await auditedRpc(
            ctx,
            deps.admin,
            'nfe_create_conta_pagar_from_nfe',
            {
              p_nfe_id: payload.nfeId,
              p_data_vencimento: payload.dataVencimento ?? null,
              p_categoria_id: payload.categoriaId ?? null,
            },
            'create_from_nfe'
          );
          return json(200, { data }, { action: 'create_from_nfe' });
        }
        default:
          return json(
            422,
            {
              code: VALIDATION_ERROR_CODE,
              message: 'Ação desconhecida',
              fields: [
                { path: 'action', message: 'Ação desconhecida', code: 'invalid_enum_value' },
              ],
            },
            { reason: 'unknown_action' }
          );
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return json(400, { error: msg }, { reason: 'rpc_error' });
    }
  };
}

function defaultDeps(): HandlerDeps {
  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!);
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  return {
    verifyJwt: async (token: string) => {
      const { data, error } = await anon.auth.getClaims(token);
      if (error || !data?.claims?.sub) return { userId: null };
      return { userId: data.claims.sub as string };
    },
    admin,
  };
}

if (import.meta.main) {
  Deno.serve(withEdgeObservability('nfe-vinculo-proxy', createHandler(defaultDeps())));
}
