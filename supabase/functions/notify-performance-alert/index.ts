// Envia notificação (Slack e/ou e-mail via Resend) para alertas críticos de performance.
// Se nenhum dos dois confirmar, o recado sai pelo Zapp.
// Chamado por automações internas autenticadas via service_role ou x-cron-secret.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { exigirChamadaInterna, type ChamadaInterna } from '../_shared/auth-guard.ts';
import { createErrorResponse, validatePayload } from '../_shared/validation.ts';
import {
  VALIDATION_ERROR_CODE,
  createValidationErrorResponse,
} from '../_shared/contract-response.ts';
import { z } from '../_shared/zod.ts';
import { corsHeaders, corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { withTimeout } from '../_shared/resilience.ts';
import { avisarNoZapp, type AvisoZapp } from '../_shared/zapp-aviso.ts';
import type { ResultadoRecado } from '../_shared/zapp-notify.ts';
import { alertShape, schema } from './schema.ts';

// Mesmo fornecedor (Resend) de monitor-health: guarda de tempo na mesma ordem.
const RESEND_TIMEOUT_MS = 10000;
// Janela em que o mesmo alerta (source + alert_key) não gera outro aviso.
const JANELA_REAVISO_MS = 24 * 60 * 60 * 1000;

type AlertBody = { alert: AlertPayload } | AlertPayload;

export interface HandlerDeps {
  getEnv: (name: string) => string | undefined;
  guardInternal: (
    req: Request,
    secretKey: string
  ) => Promise<{ ok: true; dados: ChamadaInterna } | { ok: false; resposta: Response }>;
  readJson: (req: Request) => Promise<unknown>;
  fetch: typeof fetch;
  /**
   * Grava a trilha de entrega na própria linha do alerta. `entregueEm` vem
   * nulo quando nenhum canal confirmou o envio — é assim que "ninguém foi
   * avisado" fica registrado em vez de desaparecer.
   */
  registrarEntrega: (entrega: {
    alertId: string | null;
    canais: Record<string, unknown>;
    entregueEm: string | null;
  }) => Promise<void>;
  nowIso: () => string;
  /** Segundo canal: só é usado quando nenhum outro confirmou. Sem ela, fica como antes. */
  enviarZapp?: (aviso: AvisoZapp) => Promise<ResultadoRecado>;
  /**
   * Diz se o mesmo alerta (source + alert_key), com severidade igual ou maior,
   * já teve aviso entregue na janela de reaviso. Opcional: sem ela, todo
   * alerta avisa, como antes.
   */
  jaAvisadoRecentemente?: (alerta: {
    alertId: string | null;
    source: string | null;
    alertKey: string | null;
    severity: string;
  }) => Promise<boolean>;
}

type AlertPayload = z.infer<typeof alertShape>;

export function createHandler(deps: HandlerDeps) {
  return async (req: Request): Promise<Response> => {
    const corsHeaders = corsHeadersPara(req);
    const res = (a: unknown, b = 200) => json(a, b, corsHeaders);

    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
    if (req.method !== 'POST') return res({ error: 'method_not_allowed' }, 405);

    const auth = await deps.guardInternal(req, 'internal_jobs');
    if (!auth.ok) return withCors(auth.resposta);

    let raw: unknown;
    try {
      raw = await deps.readJson(req);
    } catch (error) {
      return res(
        {
          code: VALIDATION_ERROR_CODE,
          message: 'JSON malformado',
          fields: [{ path: '$', message: 'JSON malformado', code: 'invalid_json' }],
        },
        422
      );
    }

    const parsed = validatePayload(schema, raw, 'notify-performance-alert');
    if (!parsed.success) return withCors(parsed.response);
    const alert = extractAlert(parsed.data as AlertBody);

    if (!alert?.severity) {
      return withCors(
        createValidationErrorResponse([
          { path: 'severity', message: 'Obrigatório', code: 'invalid_type' },
        ])
      );
    }

    if (alert.severity !== 'critical' && alert.severity !== 'warning') {
      return res({ ok: true, skipped: 'severity' }, 200);
    }

    // `performance_alerts` tem uma linha por (source, alert_key, hora). Consulta
    // que continua lenta ganha uma linha nova a cada hora e o gatilho AFTER
    // INSERT chama esta função de novo: o mesmo aviso saía de hora em hora
    // (medido na Resend em 14/12/2026: 5 e-mails por hora, 120 por dia).
    if (
      deps.jaAvisadoRecentemente &&
      (await deps.jaAvisadoRecentemente({
        alertId: alert.id ?? null,
        source: alert.source ?? null,
        alertKey: alert.alert_key ?? null,
        severity: alert.severity,
      }))
    ) {
      return res({ ok: true, skipped: 'ja_avisado_24h' }, 200);
    }

    const slackUrl = deps.getEnv('SLACK_WEBHOOK_URL');
    const resendKey = deps.getEnv('RESEND_API_KEY');
    const emailTo = deps.getEnv('ALERTS_EMAIL_TO');
    const emailFrom = deps.getEnv('ALERTS_EMAIL_FROM') ?? 'alerts@resend.dev';

    const emoji = alert.severity === 'critical' ? '🚨' : '⚠️';
    const title = `${emoji} Regressão de performance (${alert.severity})`;
    const ratioTxt = alert.ratio != null ? `${Number(alert.ratio).toFixed(2)}x` : '—';
    const curTxt = alert.current_value != null ? `${Math.round(alert.current_value)}ms` : '—';
    const baseTxt = alert.baseline_value != null ? `${Math.round(alert.baseline_value)}ms` : '—';
    const summary = alert.reason || alert.alert_key || 'Regressão detectada';

    const results: Record<string, unknown> = {};

    if (slackUrl) {
      const slackRes = await deps.fetch(slackUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text:
            `${title}\n*${summary}*\n• Atual: ${curTxt} • Baseline: ${baseTxt} • Ratio: ${ratioTxt}\n` +
            `• Origem: ${alert.source ?? '—'} • Amostras: ${alert.sample_count ?? '—'}` +
            (alert.query_snippet ? `\n\`\`\`${alert.query_snippet.slice(0, 400)}\`\`\`` : ''),
        }),
      });
      results.slack = { status: slackRes.status, ok: slackRes.ok };
    }

    if (resendKey && emailTo) {
      const html = `
        <h2 style="font-family:system-ui;color:${alert.severity === 'critical' ? '#dc2626' : '#d97706'}">${title}</h2>
        <p style="font-family:system-ui;font-size:15px"><strong>${summary}</strong></p>
        <table style="font-family:system-ui;font-size:13px;border-collapse:collapse">
          <tr><td style="padding:4px 8px;color:#666">Valor atual</td><td style="padding:4px 8px"><strong>${curTxt}</strong></td></tr>
          <tr><td style="padding:4px 8px;color:#666">Baseline</td><td style="padding:4px 8px">${baseTxt}</td></tr>
          <tr><td style="padding:4px 8px;color:#666">Ratio</td><td style="padding:4px 8px"><strong>${ratioTxt}</strong></td></tr>
          <tr><td style="padding:4px 8px;color:#666">Origem</td><td style="padding:4px 8px">${alert.source ?? '—'}</td></tr>
          <tr><td style="padding:4px 8px;color:#666">Amostras</td><td style="padding:4px 8px">${alert.sample_count ?? '—'}</td></tr>
          <tr><td style="padding:4px 8px;color:#666">Detectado em</td><td style="padding:4px 8px">${alert.created_at ?? deps.nowIso()}</td></tr>
        </table>
        ${alert.query_snippet ? `<pre style="background:#f5f5f5;padding:12px;border-radius:6px;font-size:12px;overflow:auto">${alert.query_snippet.replace(/</g, '&lt;')}</pre>` : ''}
        <p style="font-family:system-ui;font-size:12px;color:#666;margin-top:16px">Acesse o painel em <em>/admin/telemetria</em> para investigar.</p>
      `;

      // `deps.fetch` continua preservando a injeção; a guarda de tempo usa withTimeout.
      const resendRes = await withTimeout(
        (signal) =>
          deps.fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: emailFrom,
              to: emailTo
                .split(',')
                .map((item) => item.trim())
                .filter(Boolean),
              subject: `${title}: ${summary.slice(0, 80)}`,
              html,
            }),
            signal,
          }),
        RESEND_TIMEOUT_MS
      );
      results.email = { status: resendRes.status, ok: resendRes.ok };
    }

    const confirmou = () =>
      Object.values(results).some(
        (r) => typeof r === 'object' && r !== null && (r as { ok?: boolean }).ok === true
      );

    // Só título e resumo: o trecho da consulta pode ter dado de pessoa.
    if (!confirmou() && deps.enviarZapp) {
      const resultado = await deps.enviarZapp({
        titulo: `Finance: ${summary}`,
        texto: `Gravidade: ${alert.severity === 'critical' ? 'crítica' : 'atenção'}. Veja em Administração, Telemetria, no Finance. O e-mail de aviso não saiu.`,
        problema: `${alert.source ?? 'finance'}:${alert.alert_key ?? alert.id ?? 'sem-chave'}:${alert.severity}`,
      });
      results.zapp = { ok: resultado === 'enviado', resultado };
    }

    // Entregue = algum canal confirmou. Sem canal configurado, `results` fica
    // vazio e `entregueEm` nulo: o alerta registra que ninguém foi avisado.
    const algumCanalOk = confirmou();
    const entregueEm = algumCanalOk ? deps.nowIso() : null;

    if (!algumCanalOk) {
      console.warn(
        `[notify-performance-alert] nenhum canal confirmou o envio (canais=${JSON.stringify(results)}, origem=${auth.dados.origem})`
      );
    }

    try {
      await deps.registrarEntrega({
        alertId: alert.id ?? null,
        canais: results,
        entregueEm,
      });
    } catch (erro) {
      // A trilha não bloqueia a resposta, mas a falha dela precisa aparecer:
      // engolir o erro em silêncio foi o que escondeu por meses que nenhuma
      // notificação deixava rastro.
      console.error(
        `[notify-performance-alert] falha ao gravar a trilha de entrega do alerta ${alert.id ?? '(sem id)'}: ${
          erro instanceof Error ? erro.message : String(erro)
        }`
      );
    }

    return res({ ok: true, entregue: algumCanalOk, results }, 200);
  };
}

function defaultDeps(): HandlerDeps {
  const supaUrl = Deno.env.get('SUPABASE_URL');
  const supaKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const admin = supaUrl && supaKey ? createClient(supaUrl, supaKey) : null;

  return {
    getEnv: (name) => Deno.env.get(name),
    guardInternal: (req, secretKey) => exigirChamadaInterna(req, secretKey),
    readJson: (req) => req.json(),
    fetch: globalThis.fetch,
    enviarZapp: avisarNoZapp,
    registrarEntrega: async ({ alertId, canais, entregueEm }) => {
      if (!admin || !alertId) return;
      // A trilha vive na linha do alerta (colunas `notified_at` e
      // `notified_channels`, migration 20261201144000). `alerts_sent` não
      // serve: `alert_id` é FK para public.alerts(id), outra tabela.
      const { error } = await admin
        .from('performance_alerts')
        .update({ notified_at: entregueEm, notified_channels: canais })
        .eq('id', alertId);
      if (error) throw new Error(error.message);
    },
    nowIso: () => new Date().toISOString(),
    jaAvisadoRecentemente: async ({ alertId, source, alertKey, severity }) => {
      if (!admin || !source || !alertKey) return false;
      let consulta = admin
        .from('performance_alerts')
        .select('id')
        .eq('source', source)
        .eq('alert_key', alertKey)
        // Piora de warning para critical ainda avisa: só um aviso de severidade
        // igual ou maior segura o novo.
        .in('severity', severity === 'critical' ? ['critical'] : ['warning', 'critical'])
        .gte('notified_at', new Date(Date.now() - JANELA_REAVISO_MS).toISOString());
      if (alertId) consulta = consulta.neq('id', alertId);
      const { data, error } = await consulta.limit(1);
      // Falha na consulta não pode calar alerta: na dúvida, avisa.
      if (error) return false;
      return (data ?? []).length > 0;
    },
  };
}

function extractAlert(body: AlertBody): AlertPayload {
  if (typeof body === 'object' && body !== null && 'alert' in body) {
    return body.alert as AlertPayload;
  }

  return body as AlertPayload;
}

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function json(
  payload: unknown,
  status = 200,
  headers: Record<string, string> = corsHeaders
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json' },
  });
}

if (import.meta.main) {
  Deno.serve(withEdgeObservability('notify-performance-alert', createHandler(defaultDeps())));
}
