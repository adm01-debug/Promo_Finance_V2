// n8n-dispatch — Roteia eventos para workflows n8n com filtros por score de risco.
// POST { event_type, risk_score?, payload, entity_id? }
// Busca configs em n8n_workflow_configs (enabled + faixa de risco compatível),
// envia webhook a cada uma com retry/backoff e loga em n8n_dispatch_logs.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { segredosIguais } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { respostaIntegracaoDesativada } from '../_shared/resilience.ts';
import { parseJsonBody } from '../_shared/validation.ts';
import { problem } from '../_shared/http-errors.ts';
const log = createLogger('n8n-dispatch');

interface DispatchRequest {
  event_type: string;
  risk_score?: number;
  entity_id?: string;
  payload: Record<string, unknown>;
}

interface WorkflowConfig {
  id: string;
  name: string;
  event_type: string;
  webhook_url: string;
  enabled: boolean;
  min_risk_score: number;
  max_risk_score: number;
  filters: Record<string, unknown>;
  headers: Record<string, string>;
  retry_count: number;
  timeout_ms: number;
}

/**
 * FIN-17 — sem allowlist o cadastro de webhook vira canal de saída: quem edita
 * `n8n_workflow_configs` escolhe o destino do payload. `N8N_ALLOWED_HOSTS`
 * (separada por vírgula) fixa os domínios aceitos; sem ela, nenhum destino
 * passa (falha fechada) — a integração nunca fica aberta por omissão.
 */
export function hostPermitido(url: string, allowlist: string | undefined): boolean {
  const hosts = (allowlist ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (hosts.length === 0) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.port && parsed.port !== '443') return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  return hosts.some((h) => host === h || host.endsWith(`.${h}`));
}

/**
 * O fetch segue redirecionamento por padrao: um host da allowlist podia
 * devolver 302 para fora dela e a allowlist seria contornada. 'error' corta
 * na primeira resposta 3xx, antes de qualquer envio para outro destino.
 */
export const OPCOES_REDIRECT: RequestRedirect = 'error';

const CABECALHOS_PERMITIDOS = new Set(['content-type', 'accept', 'user-agent', 'x-webhook-token']);

/** Cabecalhos livres permitidos na config descartam credenciais de outro servico. */
export function filtrarCabecalhos(headers: Record<string, string> | null | undefined) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers ?? {})) {
    if (CABECALHOS_PERMITIDOS.has(k.toLowerCase()) && typeof v === 'string') out[k] = v;
  }
  return out;
}

function matchesFilters(
  filters: Record<string, unknown>,
  payload: Record<string, unknown>
): boolean {
  if (!filters || Object.keys(filters).length === 0) return true;
  for (const [k, v] of Object.entries(filters)) {
    if (Array.isArray(v)) {
      if (!v.includes(payload[k] as never)) return false;
    } else if (payload[k] !== v) {
      return false;
    }
  }
  return true;
}

async function dispatchWithRetry(
  cfg: WorkflowConfig,
  body: Record<string, unknown>
): Promise<{
  success: boolean;
  status?: number;
  text?: string;
  attempt: number;
  ms: number;
  error?: string;
}> {
  const start = Date.now();
  let lastErr = '';
  for (let attempt = 1; attempt <= Math.max(1, cfg.retry_count); attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), cfg.timeout_ms);
    try {
      const res = await fetch(cfg.webhook_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...filtrarCabecalhos(cfg.headers) },
        body: JSON.stringify(body),
        signal: ctrl.signal,
        redirect: OPCOES_REDIRECT,
      });
      clearTimeout(timer);
      const text = await res.text().catch(() => '');
      if (res.ok)
        return { success: true, status: res.status, text, attempt, ms: Date.now() - start };
      lastErr = `HTTP ${res.status}: ${text.slice(0, 500)}`;
    } catch (e) {
      clearTimeout(timer);
      lastErr = e instanceof Error ? e.message : String(e);
    }
    if (attempt < cfg.retry_count) await new Promise((r) => setTimeout(r, 500 * attempt));
  }
  return { success: false, attempt: cfg.retry_count, ms: Date.now() - start, error: lastErr };
}

Deno.serve(
  withEdgeObservability('n8n-dispatch', async (req) => {
    const _t0 = Date.now();
    try {
      const corsHeaders = corsHeadersPara(req);
      if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
      if (req.method !== 'POST')
        return new Response('Method not allowed', { status: 405, headers: corsHeaders });

      try {
        const expected = Deno.env.get('N8N_DISPATCH_SECRET');
        if (!expected || !segredosIguais(req.headers.get('x-n8n-secret'), expected)) {
          return problem(req, 'UNAUTHORIZED', 'unauthorized');
        }

        // Depois da validação do secret — request sem o x-n8n-secret recebe 401 e não o 503 que vazaria a config do kill-switch.
        const inativa = respostaIntegracaoDesativada('n8n', corsHeaders);
        if (inativa) return inativa;

        const __json = await parseJsonBody(req, 'n8n-dispatch');
        if (!__json.success) return __json.response;
        const raw = __json.data;
        const { z } = await import('https://deno.land/x/zod@v3.22.4/mod.ts');
        const { validatePayload, createErrorResponse } = await import('../_shared/validation.ts');
        const Schema = z
          .object({
            event_type: z.string().min(1),
            risk_score: z.number().optional(),
            entity_id: z.string().optional(),
            payload: z.record(z.any()),
          })
          .passthrough();
        const parsed = validatePayload(Schema, raw, 'n8n-dispatch');
        if (!parsed.success) return parsed.response;
        const body = parsed.data as DispatchRequest;
        if (!body.event_type || !body.payload) {
          return problem(req, 'VALIDATION_ERROR', 'event_type e payload são obrigatórios');
        }
        const risk =
          typeof body.risk_score === 'number' ? Math.max(0, Math.min(100, body.risk_score)) : 0;

        const supabase = createClient(
          Deno.env.get('SUPABASE_URL')!,
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
        );

        const { data: configs, error: cfgErr } = await supabase
          .from('n8n_workflow_configs')
          .select('*')
          .eq('enabled', true)
          .eq('event_type', body.event_type)
          .lte('min_risk_score', risk)
          .gte('max_risk_score', risk);

        if (cfgErr) throw new Error(`configs: ${cfgErr.message}`);
        const allowlist = Deno.env.get('N8N_ALLOWED_HOSTS');
        const bloqueadas: { workflow: string; motivo: string }[] = [];
        const matched = ((configs ?? []) as WorkflowConfig[]).filter((c) => {
          if (!matchesFilters(c.filters as Record<string, unknown>, body.payload)) return false;
          if (!hostPermitido(c.webhook_url, allowlist)) {
            bloqueadas.push({ workflow: c.name, motivo: 'destino fora da allowlist' });
            return false;
          }
          return true;
        });
        if (bloqueadas.length > 0) {
          log.warn('n8n-dispatch: destinos bloqueados pela allowlist', { context: { bloqueadas } });
          await log.flush();
        }

        const enriched = {
          event_type: body.event_type,
          risk_score: risk,
          entity_id: body.entity_id ?? null,
          dispatched_at: new Date().toISOString(),
          source: 'promo-finance-hub',
          data: body.payload,
        };

        const results = await Promise.all(
          matched.map(async (cfg) => {
            const r = await dispatchWithRetry(cfg, {
              ...enriched,
              workflow: { id: cfg.id, name: cfg.name },
            });
            await supabase.from('n8n_dispatch_logs').insert({
              config_id: cfg.id,
              event_type: body.event_type,
              risk_score: risk,
              payload: enriched,
              response_status: r.status ?? null,
              response_body: r.text?.slice(0, 2000) ?? null,
              success: r.success,
              attempt: r.attempt,
              duration_ms: r.ms,
              error: r.error ?? null,
            });
            await log.flush();
            return {
              workflow: cfg.name,
              success: r.success,
              status: r.status,
              attempts: r.attempt,
              error: r.error,
            };
          })
        );

        return new Response(
          JSON.stringify({
            event_type: body.event_type,
            risk_score: risk,
            dispatched: results.length,
            bloqueadas,
            results,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        log.error('n8n-dispatch error:', {
          error_message: mensagemErro(msg),
          context: contextoErro(msg),
        });
        return problem(req, 'INTERNAL', 'Erro interno no dispatch.');
      }
    } finally {
      log.info('request', { duration_ms: Date.now() - _t0 });
      await log.flush();
    }
  })
);
