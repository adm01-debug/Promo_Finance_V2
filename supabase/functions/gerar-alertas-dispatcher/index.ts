// deno-lint-ignore-file
// Edge Function: gerar-alertas-dispatcher
// Sprint 4.3 — auditoria sênior: consolida alertas em um único endpoint com
// dispatch por tipo (?tipo=financeiro|tributario|preditivo|health-score).
//
// Compatibilidade retroativa: mantém as funções antigas em produção; este
// dispatcher permite migração gradual e adição de novos tipos sem novo deploy.

import {} from '../_shared/cors.ts';
import { createLogger } from '../_shared/logger.ts';
import { getRequestId, correlationResponseHeaders } from '../_shared/correlation.ts';
import { z } from '../_shared/zod.ts';
import { createValidationErrorResponse } from '../_shared/contract-response.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';

const ALERT_TYPES = ['financeiro', 'tributario', 'preditivo', 'health-score'] as const;
type AlertType = (typeof ALERT_TYPES)[number];

const FUNCTION_MAP: Record<AlertType, string> = {
  financeiro: 'gerar-alertas',
  tributario: 'gerar-alertas-tributarios',
  preditivo: 'analise-preditiva',
  'health-score': 'calcular-health-score-operacional',
};
const ForwardedBodySchema = z.string().max(1_000_000);

Deno.serve(
  withEdgeObservability('gerar-alertas-dispatcher', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    const requestId = getRequestId(req);
    const logger = createLogger('gerar-alertas-dispatcher', requestId);
    const headers = {
      ...corsHeaders,
      ...correlationResponseHeaders(requestId),
      'Content-Type': 'application/json',
    };

    try {
      const url = new URL(req.url);
      const tipo = (url.searchParams.get('tipo') || 'financeiro').toLowerCase() as AlertType;

      if (!ALERT_TYPES.includes(tipo)) {
        logger.warn('tipo inválido', { tipo });
        return problem(
          req,
          'VALIDATION_ERROR',
          'tipo inválido',
          undefined,
          { allowed: ALERT_TYPES },
          undefined,
          headers
        );
      }

      const targetFunction = FUNCTION_MAP[tipo];
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const authHeader = req.headers.get('Authorization') || '';
      const body = req.method === 'GET' ? null : await req.text();
      const parsedBody = ForwardedBodySchema.safeParse(body ?? '');
      if (!parsedBody.success) return createValidationErrorResponse(parsedBody.error, headers);

      logger.info('dispatching', { tipo, target: targetFunction });

      const resp = await fetch(`${supabaseUrl}/functions/v1/${targetFunction}`, {
        method: req.method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader,
          'x-request-id': requestId,
          apikey: Deno.env.get('SUPABASE_ANON_KEY') || '',
        },
        body,
      });

      const data = await resp.text();
      logger.info('dispatched', { tipo, status: resp.status });

      return new Response(data, { headers, status: resp.status });
    } catch (err) {
      logger.error('dispatch failed', { error: (err as Error).message });
      return problem(
        req,
        'INTERNAL',
        'Erro interno ao despachar os alertas.',
        undefined,
        { request_id: requestId },
        undefined,
        headers
      );
    }
  })
);
