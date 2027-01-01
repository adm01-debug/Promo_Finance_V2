import { registrarAlertaPorEmail } from '../_shared/alerta-sistema.ts';
import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { exigirChamadaInterna } from '../_shared/auth-guard.ts';
import {
  corsHeaders as baseCorsHeaders,
  createErrorResponse,
  EnviarAlertaEmailSchema,
  validatePayload,
  parseJsonBody,
} from '../_shared/validation.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { assuntoSeguro, escaparHtml, textoParaHtml } from './html.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';

// Timeout do envio: mesmo fornecedor (Resend) e mesma ordem de grandeza do
// `TIMEOUT_CANAL_MS` de monitor-health; evita um lote inteiro travar num envio.
const RESEND_TIMEOUT_MS = 10000;
const log = createLogger('enviar-alerta-email');

const corsHeaders = {
  ...baseCorsHeaders,
  'Access-Control-Allow-Headers': `${baseCorsHeaders['Access-Control-Allow-Headers']}, x-cron-secret, x-internal-secret`,
};

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const auth = await exigirChamadaInterna(req, 'enviar_alerta_email');
  if (!auth.ok) return auth.resposta;

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendApiKey = Deno.env.get('RESEND_API_KEY');

    const supabase = createClient(supabaseUrl, supabaseKey);
    const __json = await parseJsonBody(req, 'enviar-alerta-email');
    if (!__json.success) return __json.response;
    const rawBody = __json.data;
    const validation = validatePayload(EnviarAlertaEmailSchema, rawBody, 'enviar-alerta-email');
    if (!validation.success) {
      return validation.response;
    }
    const { tipo, destinatario, dados } = validation.data;

    // Destinatário (e-mail) fica fora do evento: edge_function_logs é lida por
    // admin global e o texto livre não passa pela redação de chaves sensíveis.
    log.info(`Processando alerta do tipo: ${tipo}`);

    // Verificar se Resend está configurado
    if (!resendApiKey) {
      log.info('RESEND_API_KEY não configurada - simulando envio');

      // Registrar o alerta no banco mesmo sem enviar email
      const erroAlerta = await registrarAlertaPorEmail(supabase, [destinatario], {
        tipo: tipo,
        titulo: dados.titulo,
        mensagem: `[Email simulado para ${destinatario}] ${dados.mensagem}`,
        prioridade: tipo === 'ruptura' ? 'critica' : tipo === 'inadimplencia' ? 'alta' : 'media',
        acao_url: dados.urlAcao,
      });
      if (erroAlerta) log.error('alerta não registrado', { error_message: erroAlerta });

      return new Response(
        JSON.stringify({
          // OBS-08: sem provedor o e-mail NÃO saiu. Antes a resposta dizia
          // `success: true` + `simulated: true`, e quem gateia só em `success`
          // (ou só no `error` do `functions.invoke`) acreditava na entrega. O
          // alerta continua registrado em `alertas`, mas a entrega é declarada
          // como não feita para monitoramento e chamadores enxergarem a falha.
          success: false,
          delivered: false,
          simulated: true,
          motivo: 'resend_nao_configurado',
          message: 'Email não enviado - configure RESEND_API_KEY para envio real',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // O texto livre (título, mensagem e URL de ação) chega de outros fluxos e é
    // interpolado no HTML abaixo: escapar aqui — no dono da marcação — cobre
    // todos os chamadores. O assunto segue em texto puro no `subject`, então
    // perde apenas CR/LF e nao ganha entidades.
    const assunto = assuntoSeguro(dados.titulo);
    const tituloHtml = textoParaHtml(dados.titulo);
    const mensagemHtml = textoParaHtml(dados.mensagem);
    const urlAcao = escaparHtml(dados.urlAcao ?? '');
    const vencimentoHtml = dados.dataVencimento ? textoParaHtml(String(dados.dataVencimento)) : '';

    // Templates de email por tipo
    const templates: Record<string, { subject: string; html: string }> = {
      vencimento: {
        subject: `⏰ Alerta de Vencimento: ${assunto}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #f59e0b, #d97706); padding: 20px; text-align: center;">
              <h1 style="color: white; margin: 0;">⏰ Alerta de Vencimento</h1>
            </div>
            <div style="padding: 30px; background: #f9fafb;">
              <h2 style="color: #1f2937; margin-top: 0;">${tituloHtml}</h2>
              <p style="color: #4b5563; line-height: 1.6;">${mensagemHtml}</p>
              ${
                dados.valor
                  ? `<p style="font-size: 24px; font-weight: bold; color: #1f2937;">Valor: R$ ${dados.valor.toLocaleString(
                      'pt-BR',
                      { minimumFractionDigits: 2 }
                    )}</p>`
                  : ''
              }
              ${
                dados.dataVencimento
                  ? `<p style="color: #6b7280;">Vencimento: ${vencimentoHtml}</p>`
                  : ''
              }
              ${
                dados.urlAcao
                  ? `<a href="${urlAcao}" style="display: inline-block; background: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">Ver Detalhes</a>`
                  : ''
              }
            </div>
            <div style="background: #e5e7eb; padding: 15px; text-align: center; color: #6b7280; font-size: 12px;">
              Sistema Financeiro - Alerta Automático
            </div>
          </div>
        `,
      },
      inadimplencia: {
        subject: `🚨 Alerta de Inadimplência: ${assunto}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #ef4444, #dc2626); padding: 20px; text-align: center;">
              <h1 style="color: white; margin: 0;">🚨 Alerta de Inadimplência</h1>
            </div>
            <div style="padding: 30px; background: #f9fafb;">
              <h2 style="color: #1f2937; margin-top: 0;">${tituloHtml}</h2>
              <p style="color: #4b5563; line-height: 1.6;">${mensagemHtml}</p>
              ${
                dados.valor
                  ? `<p style="font-size: 24px; font-weight: bold; color: #ef4444;">Valor em atraso: R$ ${dados.valor.toLocaleString(
                      'pt-BR',
                      { minimumFractionDigits: 2 }
                    )}</p>`
                  : ''
              }
              ${
                dados.urlAcao
                  ? `<a href="${urlAcao}" style="display: inline-block; background: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">Iniciar Cobrança</a>`
                  : ''
              }
            </div>
            <div style="background: #e5e7eb; padding: 15px; text-align: center; color: #6b7280; font-size: 12px;">
              Sistema Financeiro - Alerta Automático
            </div>
          </div>
        `,
      },
      aprovacao: {
        subject: `✅ Aprovação Pendente: ${dados.titulo}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #3b82f6, #2563eb); padding: 20px; text-align: center;">
              <h1 style="color: white; margin: 0;">✅ Aprovação Necessária</h1>
            </div>
            <div style="padding: 30px; background: #f9fafb;">
              <h2 style="color: #1f2937; margin-top: 0;">${tituloHtml}</h2>
              <p style="color: #4b5563; line-height: 1.6;">${mensagemHtml}</p>
              ${
                dados.valor
                  ? `<p style="font-size: 24px; font-weight: bold; color: #1f2937;">Valor: R$ ${dados.valor.toLocaleString(
                      'pt-BR',
                      { minimumFractionDigits: 2 }
                    )}</p>`
                  : ''
              }
              ${
                dados.urlAcao
                  ? `<a href="${urlAcao}" style="display: inline-block; background: #10b981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">Aprovar Agora</a>`
                  : ''
              }
            </div>
            <div style="background: #e5e7eb; padding: 15px; text-align: center; color: #6b7280; font-size: 12px;">
              Sistema Financeiro - Alerta Automático
            </div>
          </div>
        `,
      },
      ruptura: {
        subject: `⚠️ ALERTA CRÍTICO: Risco de Ruptura de Caixa`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #7c3aed, #6d28d9); padding: 20px; text-align: center;">
              <h1 style="color: white; margin: 0;">⚠️ ALERTA CRÍTICO</h1>
            </div>
            <div style="padding: 30px; background: #fef2f2; border: 2px solid #fecaca;">
              <h2 style="color: #991b1b; margin-top: 0;">${tituloHtml}</h2>
              <p style="color: #4b5563; line-height: 1.6;">${mensagemHtml}</p>
              ${
                dados.valor
                  ? `<p style="font-size: 24px; font-weight: bold; color: #991b1b;">Déficit projetado: R$ ${Math.abs(
                      dados.valor
                    ).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>`
                  : ''
              }
              ${
                dados.urlAcao
                  ? `<a href="${urlAcao}" style="display: inline-block; background: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">Ver Fluxo de Caixa</a>`
                  : ''
              }
            </div>
            <div style="background: #e5e7eb; padding: 15px; text-align: center; color: #6b7280; font-size: 12px;">
              Sistema Financeiro - Alerta Crítico Automático
            </div>
          </div>
        `,
      },
      asaas_failure: {
        subject: `⚠️ ALERTA: Falha Crítica na Fila Asaas`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #f43f5e, #e11d48); padding: 20px; text-align: center;">
              <h1 style="color: white; margin: 0;">⚠️ FALHA NA FILA ASAAS</h1>
            </div>
            <div style="padding: 30px; background: #fff1f2; border: 2px solid #fecdd3;">
              <h2 style="color: #9f1239; margin-top: 0;">${tituloHtml}</h2>
              <p style="color: #4b5563; line-height: 1.6;">${mensagemHtml}</p>
              ${
                dados.urlAcao
                  ? `<a href="${urlAcao}" style="display: inline-block; background: #e11d48; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px;">Ver Painel de Retentativas</a>`
                  : ''
              }
            </div>
          </div>
        `,
      },
    };

    const template = templates[tipo] || templates.vencimento;

    // Enviar email via Resend
    const { response, text: responseText } = await fetchComTimeout(
      'https://api.resend.com/emails',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: Deno.env.get('RESEND_FROM') ?? 'Sistema Financeiro <alertas@resend.dev>',
          to: [destinatario],
          subject: template.subject,
          html: template.html,
        }),
      },
      RESEND_TIMEOUT_MS
    );

    const result = JSON.parse(responseText);
    log.info('Resultado do envio:', { context: { args: [result] } });

    if (!response.ok) {
      throw new Error(result.message || 'Erro ao enviar email');
    }

    // Registrar o alerta no banco
    const erroAlerta2 = await registrarAlertaPorEmail(supabase, [destinatario], {
      tipo: tipo,
      titulo: dados.titulo,
      mensagem: `[Email enviado para ${destinatario}] ${dados.mensagem}`,
      prioridade: tipo === 'ruptura' ? 'critica' : tipo === 'inadimplencia' ? 'alta' : 'media',
      acao_url: dados.urlAcao,
    });
    if (erroAlerta2) log.error('alerta não registrado', { error_message: erroAlerta2 });

    return new Response(JSON.stringify({ success: true, emailId: result.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: unknown) {
    log.error('Erro ao enviar alerta:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });
    const message = error instanceof Error ? error.message : 'Erro desconhecido';
    return problem(req, 'INTERNAL', message);
  }
};

if (import.meta.main)
  serve(
    withEdgeObservability('enviar-alerta-email', async (req) => {
      const _t0 = Date.now();
      try {
        return await handler(req);
      } finally {
        log.info('request', { duration_ms: Date.now() - _t0 });
        await log.flush();
      }
    })
  );
