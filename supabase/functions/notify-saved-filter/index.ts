// Edge function chamada pelo cliente quando uma assinatura de filtro salvo
// dispara uma notificação. Centraliza:
//  1. Gravação no histórico unificado (`notification_history`) — uma linha
//     por canal entregue, para a "central de notificações" do usuário.
//  2. Envio do e-mail (canal opcional) usando Resend, reaproveitando o
//     mesmo padrão visual do `enviar-alerta-email`.
//
// Rodamos isso server-side por dois motivos:
// - O histórico precisa ser inserido com service_role (RLS bloqueia inserts
//   do cliente, para evitar spoof de notificações por outros usuários).
// - A chave do Resend não pode vazar para o navegador.
import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { parseJsonBody } from '../_shared/validation.ts';
import { problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';

// Timeout do envio: mesmo fornecedor (Resend) e mesma ordem de grandeza do
// `TIMEOUT_CANAL_MS` de monitor-health; evita um lote inteiro travar num envio.
const RESEND_TIMEOUT_MS = 10000;
const log = createLogger('notify-saved-filter');

interface NotifyRequest {
  /** Identificador da assinatura ou do filtro de origem (para auditoria). */
  sourceRef?: string;
  /** Nome do filtro salvo, exibido no título e no e-mail. */
  filterName: string;
  /** Texto curto que vira o título da notificação (in-app/e-mail). */
  title: string;
  /** Corpo descritivo (multiline). */
  body: string;
  /** Quais canais devem ser registrados/disparados nesta chamada. */
  channels: { inapp?: boolean; email?: boolean; push?: boolean };
  /** Metadados livres anexados ao histórico (ex.: módulo, contagem). */
  metadata?: Record<string, unknown>;
  /** Link sugerido (ex.: /anomalias?filterId=...). Vai no e-mail e no histórico. */
  url?: string;
}

const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendApiKey = Deno.env.get('RESEND_API_KEY');

    // Valida JWT do chamador (verify_jwt = true por padrão no projeto;
    // ainda assim derivamos o userId a partir do header para evitar spoof).
    const authHeader = req.headers.get('Authorization') ?? '';
    const userClient = createClient(supabaseUrl, serviceKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authError } = await userClient.auth.getUser();
    if (authError || !userData.user) {
      return problem(req, 'UNAUTHORIZED', 'unauthenticated');
    }
    const userId = userData.user.id;
    const userEmail = userData.user.email ?? null;

    const __json = await parseJsonBody(req, 'notify-saved-filter');
    if (!__json.success) return __json.response;
    const raw = __json.data;
    const { z } = await import('https://deno.land/x/zod@v3.22.4/mod.ts');
    const { validatePayload, createErrorResponse } = await import('../_shared/validation.ts');
    const Schema = z
      .object({
        sourceRef: z.string().optional(),
        filterName: z.string().min(1),
        title: z.string().min(1),
        body: z.string(),
        channels: z.object({
          inapp: z.boolean().optional(),
          email: z.boolean().optional(),
          push: z.boolean().optional(),
        }),
        metadata: z.record(z.any()).optional(),
        url: z.string().optional(),
      })
      .passthrough();
    const parsed = validatePayload(Schema, raw, 'notify-saved-filter');
    if (!parsed.success) return parsed.response;
    const payload = parsed.data as NotifyRequest;
    if (!payload?.title || !payload?.filterName || !payload?.channels) {
      return problem(req, 'VALIDATION_ERROR', 'invalid_payload');
    }

    // Cliente admin para inserts no histórico (RLS bloqueia inserts client-side).
    const admin = createClient(supabaseUrl, serviceKey);

    const baseRow = {
      user_id: userId,
      source: 'saved_filter_subscription',
      source_ref: payload.sourceRef ?? null,
      title: payload.title,
      body: payload.body,
      metadata: {
        ...(payload.metadata ?? {}),
        filterName: payload.filterName,
        url: payload.url ?? null,
      } as Record<string, unknown>,
    };

    // Cada canal vira uma linha — facilita filtros na UI ("ver só e-mails").
    const insertRows: Array<
      typeof baseRow & { channel: string; status: string; error_message: string | null }
    > = [];
    if (payload.channels.inapp) {
      insertRows.push({ ...baseRow, channel: 'inapp', status: 'sent', error_message: null });
    }
    if (payload.channels.push) {
      insertRows.push({ ...baseRow, channel: 'push', status: 'sent', error_message: null });
    }

    let emailStatus: 'sent' | 'failed' | 'queued' = 'queued';
    let emailError: string | null = null;

    if (payload.channels.email) {
      if (!userEmail) {
        emailStatus = 'failed';
        emailError = 'Conta sem e-mail cadastrado';
      } else if (!resendApiKey) {
        // Sem Resend ainda registramos no histórico para o usuário ver
        // que o e-mail foi pulado e por quê.
        emailStatus = 'failed';
        emailError = 'RESEND_API_KEY não configurada';
      } else {
        try {
          const html = renderEmail({
            title: payload.title,
            body: payload.body,
            filterName: payload.filterName,
            url: payload.url,
          });
          const { response: resp, text: respText } = await fetchComTimeout(
            'https://api.resend.com/emails',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${resendApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: Deno.env.get('RESEND_FROM') ?? 'Alertas <onboarding@resend.dev>',
                to: [userEmail],
                subject: `[${payload.filterName}] ${payload.title}`,
                html,
              }),
            },
            RESEND_TIMEOUT_MS
          );
          if (!resp.ok) {
            emailStatus = 'failed';
            emailError = `Resend ${resp.status}: ${(await resp.text()).slice(0, 200)}`;
          } else {
            emailStatus = 'sent';
          }
        } catch (e) {
          emailStatus = 'failed';
          emailError = (e as Error).message.slice(0, 200);
        }
      }
      insertRows.push({
        ...baseRow,
        channel: 'email',
        status: emailStatus,
        error_message: emailError,
      });
    }

    if (insertRows.length > 0) {
      const { error: insErr } = await admin.from('notification_history').insert(insertRows);
      if (insErr) {
        log.error('[notify-saved-filter] insert history failed', {
          error_message: mensagemErro(insErr),
          context: contextoErro(insErr),
        });
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        recorded: insertRows.length,
        emailStatus: payload.channels.email ? emailStatus : null,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (e) {
    log.error('[notify-saved-filter] erro', {
      error_message: mensagemErro(e),
      context: contextoErro(e),
    });
    return problem(req, 'INTERNAL', 'Erro interno ao notificar o filtro salvo.');
  }
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderEmail(input: {
  title: string;
  body: string;
  filterName: string;
  url?: string;
}): string {
  const lines = (input.body ?? '')
    .split('\n')
    .map((l) => escapeHtml(l))
    .join('<br/>');
  const cta = input.url
    ? `<a href="${escapeHtml(
        input.url
      )}" style="display:inline-block;background:#3b82f6;color:#fff;padding:12px 24px;text-decoration:none;border-radius:6px;margin-top:20px;">Ver no app</a>`
    : '';
  return `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;">
      <div style="background:linear-gradient(135deg,#3b82f6,#1d4ed8);padding:20px;text-align:center;">
        <h1 style="color:white;margin:0;font-size:18px;">🔔 ${escapeHtml(input.filterName)}</h1>
      </div>
      <div style="padding:30px;background:#ffffff;">
        <h2 style="color:#1f2937;margin-top:0;font-size:16px;">${escapeHtml(input.title)}</h2>
        <p style="color:#4b5563;line-height:1.6;font-size:14px;">${lines}</p>
        ${cta}
      </div>
      <div style="background:#f3f4f6;padding:15px;text-align:center;color:#6b7280;font-size:12px;">
        Você recebeu este e-mail porque ativou notificações para o filtro "${escapeHtml(
          input.filterName
        )}".
      </div>
    </div>
  `;
}

serve(
  withEdgeObservability('notify-saved-filter', async (req) => {
    const _t0 = Date.now();
    try {
      return await handler(req);
    } finally {
      log.info('request', { duration_ms: Date.now() - _t0 });
      await log.flush();
    }
  })
);
