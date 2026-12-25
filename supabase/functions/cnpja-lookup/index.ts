// Edge Function: cnpja-lookup
// Consulta dados cadastrais e tributários de CNPJ via API CNPJá Plus.
// P3: cache persistente em cnpja_cache + rate limit por usuário.

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { createLogger } from '../_shared/observability.ts';
import {
  CnpjaLookupSchema,
  corsHeaders,
  validatePayload,
  createErrorResponse,
} from '../_shared/validation.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
const CACHE_TTL_DAYS = 30;
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MIN = 60;

function sanitizeCnpj(raw: string): string {
  return (raw || '').replace(/\D/g, '');
}

function isValidCnpj(cnpj: string): boolean {
  if (cnpj.length !== 14) return false;
  if (/^(\d)\1+$/.test(cnpj)) return false;
  return true;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchCnpjaWithRetry(
  cnpj: string,
  apiKey: string,
  maxRetries = 3
): Promise<Response> {
  let attempt = 0;
  let lastError: unknown = null;

  while (attempt <= maxRetries) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);

      const res = await fetch(`https://api.cnpja.com/office/${cnpj}`, {
        method: 'GET',
        headers: {
          Authorization: apiKey,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (res.status === 429 || res.status >= 500) {
        if (attempt === maxRetries) return res;
        const backoff = 2 ** attempt * 500 + Math.random() * 250;
        await sleep(backoff);
        attempt += 1;
        continue;
      }

      return res;
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) throw err;
      const backoff = 2 ** attempt * 500 + Math.random() * 250;
      await sleep(backoff);
      attempt += 1;
    }
  }

  throw lastError ?? new Error('CNPJá: falha desconhecida após retries');
}

/** Lê o cache vigente sem chamar o provedor. Devolve `null` quando não há entrada válida. */
async function lerCache(
  admin: ReturnType<typeof createClient>,
  cnpj: string
): Promise<{ data: unknown; fetched_at: string } | null> {
  const { data } = await admin
    .from('cnpja_cache')
    .select('data, fetched_at, expires_at')
    .eq('cnpj', cnpj)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  return (data as { data: unknown; fetched_at: string } | null) ?? null;
}

Deno.serve(
  withEdgeObservability('cnpja-lookup', async (req: Request) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const logger = createLogger('cnpja-lookup', getRequestId(req));
    const t0 = Date.now();
    logger.info('fn_start');

    try {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader?.startsWith('Bearer ')) {
        return problem(req, 'UNAUTHORIZED', 'Não autenticado');
      }

      const supabaseUrl = Deno.env.get('SUPABASE_URL');
      const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
      const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
      if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
        return problem(req, 'INTERNAL', 'Configuração Supabase ausente');
      }

      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });

      const token = authHeader.replace('Bearer ', '');
      const { data: claims, error: claimsError } = await userClient.auth.getClaims(token);
      // Exigir `sub`: a anon key (pública) também é um JWT válido do projeto,
      // mas não carrega subject — sem esta checagem ela passaria o guard.
      if (claimsError || !claims?.claims?.sub) {
        return problem(req, 'UNAUTHORIZED', 'Token inválido');
      }

      const userId = claims.claims.sub as string;

      if (req.method !== 'POST') {
        return problem(req, 'METHOD_NOT_ALLOWED', 'Método não permitido');
      }

      const rawBody = await req.json().catch(() => ({}));
      const validation = validatePayload(CnpjaLookupSchema, rawBody, 'cnpja-lookup');
      if (!validation.success) {
        return validation.response;
      }

      const cnpj = sanitizeCnpj(String(validation.data.cnpj));

      if (!isValidCnpj(cnpj)) {
        return createErrorResponse('CNPJ inválido. Informe 14 dígitos.', undefined, req);
      }

      // Cliente admin para cache e rate limit
      const admin = createClient(supabaseUrl, serviceRoleKey);
<<<<<<< HEAD

      // `somenteCache`: o cadastro já aberto quer só a situação já conhecida —
      // não gasta rate limit nem chama o provedor.
=======
      // 1) Cache persistente — `force` é reconsulta manual: pula o cache (o rate limit segue valendo).
      // FIS-35: `somenteCache` — o cadastro já aberto só quer a situação
      // já conhecida: não gasta rate limit nem chama o provedor.
>>>>>>> 19aa5fe99 (feat(fis35): absorve #1279 — selo de situacao cadastral lido do cache)
      const somenteCache = validation.data.somenteCache === true;
      // `force`: reconsulta manual — pula o cache, mas o rate limit segue valendo.
      const forcarReconsulta = validation.data.force === true;

      // 1) Cache persistente (pulado quando `force`)
      let cached: { data: unknown; fetched_at: string } | null = null;
      if (!forcarReconsulta) {
        cached = await lerCache(admin, cnpj);
      }

      if (cached) {
        logger.info('cache_hit', {
          duration_ms: Date.now() - t0,
          status_code: 200,
          context: { cnpj, fetched_at: cached.fetched_at },
        });
        await logger.flush();
        return new Response(
          JSON.stringify({
            data: cached.data,
            cached: true,
            cached_at: cached.fetched_at,
          }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      if (somenteCache) {
<<<<<<< HEAD
        // Sem cache: o cadastro fica sem badge em vez de consumir cota do provedor.
=======
        // Sem cache: o cadastro fica sem selo em vez de consumir cota do provedor.
>>>>>>> 19aa5fe99 (feat(fis35): absorve #1279 — selo de situacao cadastral lido do cache)
        logger.info('cache_miss_somente_cache', {
          duration_ms: Date.now() - t0,
          status_code: 200,
          context: { cnpj },
        });
        await logger.flush();
        return new Response(JSON.stringify({ data: null, cached: false, sem_cache: true }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      logger.info('cache_miss', { context: { cnpj } });

      // 2) Rate limit antes de chamada externa
      const { data: allowed, error: rlError } = await admin.rpc('cnpja_check_rate_limit', {
        _user_id: userId,
        _max: RATE_LIMIT_MAX,
        _window_minutes: RATE_LIMIT_WINDOW_MIN,
      });

      if (rlError) {
        logger.warn('rate_limit_check_failed', {
          error_message: rlError.message,
          context: { userId },
        });
        await logger.flush();
        return problem(
          req,
          'UPSTREAM_ERROR',
          'Serviço de rate limit indisponível. Tente novamente em instantes.',
          undefined,
          undefined,
          503
        );
      } else if (allowed === false) {
        logger.warn('rate_limit_exceeded', {
          status_code: 429,
          context: { userId, max: RATE_LIMIT_MAX, window_min: RATE_LIMIT_WINDOW_MIN },
        });
        await logger.flush();
        return problem(
          req,
          'RATE_LIMITED',
          `Limite de ${RATE_LIMIT_MAX} consultas por ${RATE_LIMIT_WINDOW_MIN} minutos atingido. Tente novamente mais tarde.`
        );
      }

      // 3) Chamada externa
      const apiKey = Deno.env.get('CNPJA_API_KEY');
      if (!apiKey) {
        return problem(req, 'INTERNAL', 'CNPJA_API_KEY não configurada');
      }

      const tApi = Date.now();
      const res = await fetchCnpjaWithRetry(cnpj, apiKey.trim());
      const text = await res.text();
      logger.info('external_api_call', {
        duration_ms: Date.now() - tApi,
        status_code: res.status,
        context: { cnpj, provider: 'cnpja' },
      });

      if (!res.ok) {
        // Repassa o status do provedor (ex.: 404 de CNPJ inexistente).
        return problem(
          req,
          'UPSTREAM_ERROR',
          `CNPJá retornou ${res.status}`,
          undefined,
          { detail: text.slice(0, 500) },
          res.status
        );
      }

      let raw: any;
      try {
        raw = JSON.parse(text);
      } catch {
        return problem(req, 'UPSTREAM_ERROR', 'Resposta CNPJá inválida');
      }

      const company = raw?.company ?? {};
      const address = raw?.address ?? {};
      const mainActivity = raw?.mainActivity ?? {};
      const sideActivities = Array.isArray(raw?.sideActivities) ? raw.sideActivities : [];
      const simples = company?.simples ?? null;
      const simei = company?.simei ?? null;

      let regimeAtual: 'simples' | 'mei' | 'presumido_real' = 'presumido_real';
      if (simei?.optant) regimeAtual = 'mei';
      else if (simples?.optant) regimeAtual = 'simples';

      const normalized = {
        cnpj,
        razaoSocial: company?.name ?? raw?.alias ?? '',
        nomeFantasia: raw?.alias ?? '',
        situacaoCadastral: raw?.status?.text ?? null,
        dataAbertura: raw?.founded ?? null,
        capitalSocial: company?.equity ?? null,
        naturezaJuridica: company?.nature?.text ?? null,
        porte: company?.size?.text ?? null,
        regimeAtual,
        simplesOptante: !!simples?.optant,
        meiOptante: !!simei?.optant,
        cnaePrincipal: mainActivity?.id
          ? {
              codigo: String(mainActivity.id),
              descricao: mainActivity.text ?? '',
            }
          : null,
        cnaesSecundarios: sideActivities.map((s: any) => ({
          codigo: String(s.id ?? ''),
          descricao: s.text ?? '',
        })),
        endereco: {
          logradouro: address?.street ?? '',
          numero: address?.number ?? '',
          complemento: address?.details ?? '',
          bairro: address?.district ?? '',
          cidade: address?.city ?? '',
          uf: address?.state ?? '',
          cep: address?.zip ?? '',
        },
        raw,
      };

      // 4) Persistir cache
      const fetchedAt = new Date();
      const expiresAt = new Date(fetchedAt.getTime() + CACHE_TTL_DAYS * 24 * 60 * 60 * 1000);
      const { error: upsertError } = await admin.from('cnpja_cache').upsert({
        cnpj,
        data: normalized,
        situacao_cadastral: normalized.situacaoCadastral,
        fetched_at: fetchedAt.toISOString(),
        expires_at: expiresAt.toISOString(),
      });
      if (upsertError) {
        logger.warn('cache_upsert_failed', { error_message: upsertError.message });
      }

      logger.info('fn_success', {
        duration_ms: Date.now() - t0,
        status_code: 200,
        context: { cnpj, cached: false },
      });
      await logger.flush();
      return new Response(
        JSON.stringify({
          data: normalized,
          cached: false,
          cached_at: fetchedAt.toISOString(),
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro inesperado';
      logger.error('fn_failure', {
        duration_ms: Date.now() - t0,
        status_code: 500,
        error_message: message,
      });
      await logger.flush();
      return problem(req, 'INTERNAL', message);
    }
  })
);
