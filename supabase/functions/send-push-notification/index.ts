import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { exigirInternaOuUsuario, exigirPapel } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { parseJsonBody } from '../_shared/validation.ts';
import { problem } from '../_shared/http-errors.ts';
import { assinaturaVapid, criptografarPayload } from './webpush.ts';
const log = createLogger('send-push-notification');

interface PushNotificationRequest {
  userId?: string;
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: Record<string, unknown>;
  prioridade?: 'baixa' | 'media' | 'alta' | 'critica';
}

// O VAPID precisa de um `sub` (RFC 8292). Vem de VAPID_SUBJECT; se o operador
// não configurou, usa a origem pública do app — nunca um endereço inventado.
function subjectVapid(): string {
  const explicito = Deno.env.get('VAPID_SUBJECT');
  if (explicito) return explicito;
  const appUrl =
    Deno.env.get('APP_PUBLIC_URL') ??
    Deno.env.get('APP_BASE_URL') ??
    Deno.env.get('PUBLIC_APP_URL');
  if (appUrl) return new URL(appUrl).origin;
  throw new Error('VAPID_SUBJECT ausente: configure VAPID_SUBJECT ou APP_PUBLIC_URL');
}

function urgencia(prioridade?: PushNotificationRequest['prioridade']): string {
  switch (prioridade) {
    case 'critica':
      return 'high';
    case 'alta':
      return 'high';
    case 'baixa':
      return 'low';
    default:
      return 'normal';
  }
}

// Envio real: corpo criptografado com a p256dh/auth do subscription (RFC 8291)
// e JWT VAPID assinado (RFC 8292). Antes era um POST cru — nenhum serviço de
// push aceita isso, então a notificação só aparecia pela tabela `alertas`.
async function sendWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: string,
  vapid: { publicKey: string; privateKey: string; subject: string },
  prioridade?: PushNotificationRequest['prioridade']
): Promise<Response> {
  log.info('[send-push-notification] Sending to endpoint:', {
    context: { args: [subscription.endpoint] },
  });

  const { authorization } = await assinaturaVapid({
    endpoint: subscription.endpoint,
    publicKey: vapid.publicKey,
    privateKey: vapid.privateKey,
    subject: vapid.subject,
  });
  const { corpo } = await criptografarPayload({
    payload,
    p256dh: subscription.p256dh,
    auth: subscription.auth,
  });

  try {
    const response = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
        Urgency: urgencia(prioridade),
        Authorization: authorization,
      },
      body: corpo as unknown as BodyInit,
      // Etapa 183: endpoint de push que não responde prendia a invocação.
      signal: AbortSignal.timeout(10_000),
    });

    log.info('[send-push-notification] Push response status:', {
      context: { args: [response.status] },
    });
    return response;
  } catch (error) {
    log.error('[send-push-notification] Push send error:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });
    throw error;
  }
}

export async function handler(req: Request): Promise<Response> {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return problem(req, 'METHOD_NOT_ALLOWED', 'method_not_allowed');
  }

  const acesso = await exigirInternaOuUsuario(req, 'send_push_notification');
  if (!acesso.ok) return acesso.resposta;

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY');
    // Só resolve quando há par VAPID: sem chaves o fluxo cai no alerta em banco.
    const subject = vapidPublicKey && vapidPrivateKey ? subjectVapid() : '';

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const __json = await parseJsonBody(req, 'send-push-notification');
    if (!__json.success) return __json.response;
    const raw = __json.data;
    const { z } = await import('https://deno.land/x/zod@v3.22.4/mod.ts');
    const { validatePayload, createErrorResponse } = await import('../_shared/validation.ts');
    const Schema = z
      .object({
        userId: z.string().uuid().optional(),
        title: z.string().min(1),
        body: z.string().min(1),
        icon: z.string().optional(),
        badge: z.string().optional(),
        tag: z.string().optional(),
        data: z.record(z.any()).optional(),
        prioridade: z.enum(['baixa', 'media', 'alta', 'critica']).optional(),
      })
      .passthrough();
    const parsed = validatePayload(Schema, raw, 'send-push-notification');
    if (!parsed.success) return parsed.response;
    const { userId, title, body, icon, badge, tag, data, prioridade } =
      parsed.data as PushNotificationRequest;
    let targetUserId: string;
    if (acesso.dados.origem === 'interna') {
      // Automação não possui identidade de usuário. Exigir destinatário evita
      // que service_role transforme este endpoint em broadcast global.
      if (!userId) {
        return problem(req, 'UNPROCESSABLE', 'user_id_obrigatorio_para_automacao');
      }
      targetUserId = userId;
    } else {
      targetUserId = userId ?? acesso.dados.userId!;
    }

    if (acesso.dados.origem === 'usuario' && targetUserId !== acesso.dados.userId) {
      const admin = await exigirPapel(req, ['admin']);
      if (!admin.ok) return admin.resposta;
    }

    log.info('[send-push-notification] Enviando notificação:', {
      context: {
        args: [
          {
            userId: targetUserId,
            prioridade,
          },
        ],
      },
    });

    // Buscar subscriptions ativas
    let query = supabase.from('push_subscriptions').select('*').eq('ativo', true);

    query = query.eq('user_id', targetUserId);

    const { data: subscriptions, error: fetchError } = await query;

    if (fetchError) {
      log.error('[send-push-notification] Erro ao buscar subscriptions:', {
        error_message: mensagemErro(fetchError),
        context: contextoErro(fetchError),
      });
      throw fetchError;
    }

    if (!subscriptions || subscriptions.length === 0) {
      log.info('[send-push-notification] Nenhuma subscription ativa encontrada');
      return new Response(
        JSON.stringify({ success: true, sent: 0, message: 'Nenhuma subscription ativa' }),
        { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    log.info(`[send-push-notification] Encontradas ${subscriptions.length} subscriptions`);

    // Preparar payload da notificação
    const payload = JSON.stringify({
      title,
      body,
      icon: icon || '/favicon.ico',
      badge: badge || '/favicon.ico',
      tag: tag || 'security-alert',
      data: data || { url: '/alertas' },
      prioridade,
      timestamp: new Date().toISOString(),
    });

    let successCount = 0;
    let failCount = 0;

    // Enviar para cada subscription
    for (const subscription of subscriptions) {
      try {
        // If we have VAPID keys and subscription has push info, try real push
        if (
          vapidPublicKey &&
          vapidPrivateKey &&
          subscription.endpoint &&
          subscription.p256dh &&
          subscription.auth
        ) {
          try {
            const pushResponse = await sendWebPush(
              {
                endpoint: subscription.endpoint,
                p256dh: subscription.p256dh,
                auth: subscription.auth,
              },
              payload,
              { publicKey: vapidPublicKey, privateKey: vapidPrivateKey, subject },
              prioridade
            );

            if (pushResponse.ok || pushResponse.status === 201) {
              log.info(
                `[send-push-notification] Push enviado com sucesso para user ${subscription.user_id}`
              );
              successCount++;
              continue;
            } else if (pushResponse.status === 410 || pushResponse.status === 404) {
              // Subscription is no longer valid, mark as inactive
              log.info(
                `[send-push-notification] Subscription expirada para user ${subscription.user_id}, desativando...`
              );
              await supabase
                .from('push_subscriptions')
                .update({ ativo: false })
                .eq('id', subscription.id);
              failCount++;
              continue;
            }
          } catch (pushError) {
            log.error(`[send-push-notification] Erro no push para subscription:`, {
              error_message: mensagemErro(pushError),
              context: contextoErro(pushError),
            });
          }
        }

        // Fallback: Criar alerta no banco para mostrar na UI
        log.info(
          `[send-push-notification] Criando alerta no banco para user ${subscription.user_id}`
        );
        await supabase.from('alertas').insert({
          tipo: 'push_notification',
          titulo: title,
          mensagem: body,
          prioridade: prioridade || 'media',
          user_id: subscription.user_id,
          acao_url: (data?.url as string) || '/alertas',
        });

        successCount++;
      } catch (error) {
        log.error(`[send-push-notification] Erro ao processar subscription:`, {
          error_message: mensagemErro(error),
          context: contextoErro(error),
        });
        failCount++;
      }
    }

    log.info(`[send-push-notification] Resultado: ${successCount} sucesso, ${failCount} falhas`);

    return new Response(
      JSON.stringify({
        success: true,
        sent: successCount,
        failed: failCount,
        total: subscriptions.length,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
    log.error('[send-push-notification] Erro:', {
      error_message: mensagemErro(errorMessage),
      context: contextoErro(errorMessage),
    });
    return problem(req, 'INTERNAL', errorMessage);
  }
}

if (import.meta.main)
  serve(
    withEdgeObservability('send-push-notification', async (req) => {
      const _t0 = Date.now();
      try {
        return await handler(req);
      } finally {
        log.info('request', { duration_ms: Date.now() - _t0 });
        await log.flush();
      }
    })
  );
