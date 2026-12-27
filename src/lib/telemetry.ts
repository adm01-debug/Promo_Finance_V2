/**
 * Telemetria de erros e performance frontend
 *
 * Captura window.onerror, unhandledrejection e Web Vitals (LCP, FID, CLS, etc.),
 * persistindo em frontend_error_logs e frontend_performance_logs.
 *
 * Também registra eventos de navegação (N-151/N-152: nav_page_view e nav_back)
 * na mesma tabela de performance, sem DDL: metric_name = evento, value =
 * permanência em ms, rating = label/rota ou método do Voltar, url = rota
 * redigida e navigation_type = PUSH/POP/REPLACE ou in_app/parent.
 *
 * Uso: chamar `initTelemetry()` uma única vez em src/main.tsx.
 */

import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { logger } from '@/lib/logger';
import { redactPath } from '@/lib/error-tracking';
import { env } from '@/config/env';
import { onCLS, onINP, onLCP, onFCP, onTTFB, Metric } from 'web-vitals';

// Breadcrumbs para rastreamento de ações do usuário e chamadas Supabase
// (Json para persistir em frontend_error_logs.metadata sem casts)
type BreadcrumbData = Record<string, Json> | undefined;
const breadcrumbs: Array<{ message: string; timestamp: string; data?: BreadcrumbData }> = [];
const MAX_BREADCRUMBS = 20;

// Chaves de breadcrumb que carregam URL/path — redigidas na entrada para
// o token de /convite|contador/ nunca chegar a frontend_error_logs.metadata
// quando um componente futuro navegar a partir de rota sensível.
const BREADCRUMB_URL_KEYS = /^(from|to|path|pathname|url|href|search|query|redirect|route|state)$/i;

// redactPath decodifica %2F, remove query/hash e cobre URLs absolutas —
// pathSemSegredo só olha pathname relativo e deixaria
// 'https://app/convite/<token>' passar cru.
function sanitizeBreadcrumbValue(v: Json): Json {
  if (typeof v === 'string') return redactPath(v);
  if (Array.isArray(v)) return v.map(sanitizeBreadcrumbValue);
  if (v !== null && typeof v === 'object') return sanitizeBreadcrumbData(v as BreadcrumbData) ?? v;
  return v;
}

// Chaves fora da lista ainda podem conter containers com campos de URL
// aninhados ({context:{url:'/convite/…'}}) — recursão só em containers;
// strings comuns ficam intactas (redigir tudo apagaria texto legítimo).
function sanitizeBreadcrumbNested(v: Json): Json {
  if (Array.isArray(v)) return v.map(sanitizeBreadcrumbNested);
  if (v !== null && typeof v === 'object') return sanitizeBreadcrumbData(v as BreadcrumbData) ?? v;
  return v;
}

export function sanitizeBreadcrumbData(data: BreadcrumbData): BreadcrumbData {
  if (!data) return data;
  const out: Record<string, Json> = {};
  for (const [k, v] of Object.entries(data)) {
    out[k] = BREADCRUMB_URL_KEYS.test(k) ? sanitizeBreadcrumbValue(v) : sanitizeBreadcrumbNested(v);
  }
  return out;
}

export function addBreadcrumb(message: string, data?: BreadcrumbData) {
  breadcrumbs.push({
    message,
    data: sanitizeBreadcrumbData(data),
    timestamp: new Date().toISOString(),
  });
  if (breadcrumbs.length > MAX_BREADCRUMBS) breadcrumbs.shift();
}

type Severity = 'error' | 'warning' | 'critical';

interface TelemetryPayload {
  message: string;
  stack?: string | null;
  url?: string;
  user_agent?: string;
  severity?: Severity;
  breadcrumbs?: typeof breadcrumbs;
  context?: Record<string, Json>;
}

let initialized = false;
// A assinatura acontece dentro do initTelemetry — no nível do módulo ela
// quebraria os testes que mockam o client (supabase.auth indefinido).
let cachedAccessToken: string | null = null;
// O flush de unload não pode await getUser() — user.id fica em cache aqui.
let cachedUserId: string | null = null;

export type NavEvent = 'nav_page_view' | 'nav_back';

export interface NavEventData {
  /** Rota em que o evento ocorreu (nav_back: origem; nav_page_view: rota visitada). */
  from?: string;
  /** Destino do Voltar (sem coluna própria na tabela; mantido na API do evento). */
  to?: string;
  /** Permanência na rota, em ms (nav_page_view). */
  duracaoMs?: number;
  /** Método do Voltar: button | swipe | keyboard | programmatic. */
  method?: string;
  /** O Voltar usou a pilha interna (navigate(-1)) em vez de subir para a rota-pai. */
  inApp?: boolean;
  /** Rótulo legível da rota visitada (ex.: "Contas a Pagar"). */
  routeLabel?: string;
  /** Tipo de navegação que levou à rota (PUSH | POP | REPLACE). */
  navType?: string;
}

interface NavEventRow {
  event: NavEvent;
  from: string;
  value: number;
  rating: string;
  navType: string;
}

const errorQueue: TelemetryPayload[] = [];
const perfQueue: Metric[] = [];
const navQueue: NavEventRow[] = [];
let flushing = false;

const MAX_QUEUE = 50;
const FLUSH_DEBOUNCE_MS = 2000;
let flushTimer: ReturnType<typeof setTimeout> | null = null;

// URLs persistidas vão sem query/hash: parâmetros carregam segredos de
// fluxo (tokens de convite, magic links) que não devem pousar em
// frontend_error_logs/frontend_performance_logs.
// Rotas que embutem segredo no path. O React Router casa case-insensitive
// e tolera trailing slash/sub-path — prefixo + toLowerCase cobre todos os
// casos (mesma regra de isSensitiveRoute em src/lib/navigation.ts).
const SENSITIVE_PATH_PREFIXES = ['/convite/', '/contador/', '/portal/'];

function pathSemSegredo(pathname: string): string {
  // pathname do URL() mantém %-encoding: '/convite%2F<token>' não casa o
  // prefixo cru — decodifica antes de comparar (mesma premissa do redactPath).
  let decodificado = pathname;
  try {
    decodificado = decodeURIComponent(pathname);
  } catch {
    // pathname mal encodado — compara com o texto cru
  }
  const lower = decodificado.toLowerCase();
  const prefixo = SENSITIVE_PATH_PREFIXES.find((p) => lower.startsWith(p));
  return prefixo ? decodificado.slice(0, prefixo.length) + '[redacted]' : decodificado;
}

function urlSanitizada(urlCompleta: string): string {
  try {
    const u = new URL(urlCompleta);
    return u.origin + pathSemSegredo(u.pathname);
  } catch {
    return window.location.origin + pathSemSegredo(window.location.pathname);
  }
}

function buildErrorRows(userId: string | null, batch: TelemetryPayload[]) {
  return batch.map((p) => ({
    user_id: userId,
    error_message: redactPath(p.message).slice(0, 2000),
    error_stack: p.stack?.slice(0, 8000) ?? null,
    url: urlSanitizada(p.url ?? window.location.href),
    user_agent: p.user_agent ?? navigator.userAgent,
    severity: p.severity ?? 'error',
    metadata: { ...(p.context ?? {}), breadcrumbs: p.breadcrumbs },
  }));
}

function buildPerfRows(userId: string | null, batch: Metric[]) {
  return batch.map((m) => ({
    user_id: userId,
    metric_name: m.name,
    value: m.value,
    rating: m.rating,
    url: urlSanitizada(window.location.href),
    user_agent: navigator.userAgent,
    navigation_type: (m as Metric & { navigationType?: string }).navigationType || 'navigate',
  }));
}

// N-154: UUID no path vira :id para que /admin/insights-ia/anomalia/<uuid1>
// e <uuid2> sejam a mesma rota nas agregações de navegação.
const UUID_SEGMENTO = /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi;

export function pathNavSanitizado(pathname: string): string {
  return pathSemSegredo(pathname).replace(UUID_SEGMENTO, '/:id');
}

function buildNavRows(userId: string | null, batch: NavEventRow[]) {
  return batch.map((n) => ({
    user_id: userId,
    metric_name: n.event,
    value: n.value,
    rating: n.rating,
    url: window.location.origin + pathNavSanitizado(n.from),
    user_agent: navigator.userAgent,
    navigation_type: n.navType,
  }));
}

// O unload fecha a aba antes do flush async terminar (await getUser +
// inserts). `fetch` com keepalive continua depois do unload — mesma
// semântica do sendBeacon, mas aceitando os headers que o PostgREST exige.
// keepalive limita ~64KiB no TOTAL dos corpos pendentes (não por request):
// um lote maior é rejeitado depois que splice(0) esvaziou a fila, e a
// telemetria se perde. O orçamento abaixo é único para os dois POSTs e
// erros têm prioridade sobre métricas.
const KEEPALIVE_ORCAMENTO_BYTES = 60_000;

function loteKeepalive<T>(rows: T[], orcamento: number): T[] {
  const encoder = new TextEncoder();
  const lote: T[] = [];
  let usado = 2; // colchetes do array serializado
  for (const row of rows) {
    // bytes UTF-8 do corpo real, não unidades UTF-16 do .length
    const tam = encoder.encode(JSON.stringify(row)).length + 1; // vírgula
    if (usado + tam > orcamento) break;
    lote.push(row);
    usado += tam;
  }
  return lote;
}

function flushQueuesKeepalive(userId: string | null): void {
  if (!cachedAccessToken) return;
  const headers = {
    apikey: env.SUPABASE_PUBLISHABLE_KEY,
    authorization: `Bearer ${cachedAccessToken}`,
    'content-type': 'application/json',
    prefer: 'return=minimal',
  };
  const post = (tabela: string, rows: Record<string, unknown>[]) =>
    fetch(`${env.SUPABASE_URL}/rest/v1/${tabela}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(rows),
      keepalive: true,
    }).catch(() => {});
  let orcamento = KEEPALIVE_ORCAMENTO_BYTES;
  if (errorQueue.length > 0) {
    // consome da fila só o que efetivamente entra no lote — o excedente
    // fica para o próximo flush em vez de ser perdido pelo splice(0)
    const rows = loteKeepalive(buildErrorRows(userId, errorQueue), orcamento);
    errorQueue.splice(0, rows.length);
    if (rows.length > 0) {
      void post('frontend_error_logs', rows);
      // desconto também em bytes UTF-8, como a seleção do lote
      orcamento -= new TextEncoder().encode(JSON.stringify(rows)).length;
    }
  }
  if (perfQueue.length > 0 && orcamento > 0) {
    const rows = loteKeepalive(buildPerfRows(userId, perfQueue), orcamento);
    perfQueue.splice(0, rows.length);
    if (rows.length > 0) {
      void post('frontend_performance_logs', rows);
      orcamento -= new TextEncoder().encode(JSON.stringify(rows)).length;
    }
  }
  if (navQueue.length > 0 && orcamento > 0) {
    const rows = loteKeepalive(buildNavRows(userId, navQueue), orcamento);
    navQueue.splice(0, rows.length);
    if (rows.length > 0) void post('frontend_performance_logs', rows);
  }
}

async function flushQueues(): Promise<void> {
  if (flushing || (errorQueue.length === 0 && perfQueue.length === 0 && navQueue.length === 0))
    return;
  flushing = true;

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // RLS exige usuário autenticado para inserts nessas tabelas.
    // Quando anônimo, descarta a fila para evitar 401 em loop no console.
    if (!user) {
      errorQueue.length = 0;
      perfQueue.length = 0;
      navQueue.length = 0;
      return;
    }

    // 1. Process errors
    if (errorQueue.length > 0) {
      const batch = errorQueue.splice(0, errorQueue.length);
      const rows = buildErrorRows(user?.id ?? null, batch);
      // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
      await supabase.from('frontend_error_logs').insert(rows);
    }

    // 2. Process performance metrics
    if (perfQueue.length > 0) {
      const batch = perfQueue.splice(0, perfQueue.length);
      const rows = buildPerfRows(user?.id ?? null, batch);
      // eslint-disable-next-line local/no-floating-supabase-write -- débito de integridade de escrita, herdado do inventário da Etapa 15
      await supabase.from('frontend_performance_logs').insert(rows);
    }

    // 3. Eventos de navegação (N-151/N-152)
    if (navQueue.length > 0) {
      const batch = navQueue.splice(0, navQueue.length);
      const rows = buildNavRows(user?.id ?? null, batch);
      // eslint-disable-next-line local/no-floating-supabase-write -- mesma fila das métricas de performance
      await supabase.from('frontend_performance_logs').insert(rows);
    }
  } catch (err) {
    logger.warn('[telemetry] Exceção ao enviar batches:', err);
  } finally {
    flushing = false;
  }
}

function scheduleFlush(): void {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    void flushQueues();
  }, FLUSH_DEBOUNCE_MS);
}

export function reportError(payload: TelemetryPayload): void {
  if (errorQueue.length >= MAX_QUEUE) errorQueue.shift();
  errorQueue.push({ ...payload, breadcrumbs: [...breadcrumbs] });
  scheduleFlush();
}

function reportMetric(metric: Metric): void {
  if (perfQueue.length >= MAX_QUEUE) perfQueue.shift();
  perfQueue.push(metric);
  scheduleFlush();
}

/**
 * Enfileira um evento de navegação (N-151 nav_page_view / N-152 nav_back).
 * Usa a mesma fila, debounce e flush keepalive das métricas de Web Vitals.
 */
export function reportNavEvent(event: NavEvent, data: NavEventData = {}): void {
  const row: NavEventRow =
    event === 'nav_back'
      ? {
          event,
          from: data.from ?? window.location.pathname,
          value: 0,
          rating: data.method ?? 'programmatic',
          navType: data.inApp ? 'in_app' : 'parent',
        }
      : {
          event,
          from: data.from ?? window.location.pathname,
          value: Math.max(0, Math.round(data.duracaoMs ?? 0)),
          rating: data.routeLabel ?? '',
          navType: data.navType ?? 'navigate',
        };
  if (navQueue.length >= MAX_QUEUE) navQueue.shift();
  navQueue.push(row);
  scheduleFlush();
}

export function initTelemetry(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  // Errors
  window.addEventListener('error', (event) => {
    reportError({
      message: event.message || 'Unknown error',
      stack: event.error?.stack,
      url: event.filename || urlSanitizada(window.location.href),
      severity: 'error',
      context: { lineno: event.lineno, colno: event.colno },
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message =
      reason instanceof Error ? reason.message : String(reason ?? 'Unhandled rejection');
    reportError({
      message,
      stack: reason instanceof Error ? reason.stack : undefined,
      severity: 'error',
      context: { type: 'unhandledrejection' },
    });
  });

  // Web Vitals
  try {
    onCLS(reportMetric);
    onINP(reportMetric);
    onLCP(reportMetric);
    onFCP(reportMetric);
    onTTFB(reportMetric);
  } catch (err) {
    logger.warn('[telemetry] Erro ao registrar web-vitals:', err);
  }

  supabase.auth.onAuthStateChange((_event, session) => {
    cachedAccessToken = session?.access_token ?? null;
    cachedUserId = session?.user?.id ?? null;
  });

  window.addEventListener('beforeunload', () => {
    if (errorQueue.length > 0 || perfQueue.length > 0 || navQueue.length > 0) {
      // keepalive: o fetch async comum morreria com a aba antes do await.
      flushQueuesKeepalive(cachedUserId);
    }
  });

  logger.info('[telemetry] Inicializado com Web Vitals');
}
