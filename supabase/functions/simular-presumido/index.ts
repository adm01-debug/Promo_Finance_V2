import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { simularPresumido } from '../_shared/tributario-logic.ts';
import {
  corsHeaders,
  validatePayload,
  createErrorResponse,
  ParametrosSimulacaoSchema,
  parseJsonBody,
} from '../_shared/validation.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro } from '../_shared/erros.ts';

const log = createLogger('simular-presumido');

serve(
  withEdgeObservability('simular-presumido', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

    try {
      const guard = await exigirUsuario(req);
      if (!guard.ok) return guard.resposta;

      const __json = await parseJsonBody(req, 'simular-presumido');
      if (!__json.success) return __json.response;
      const raw = __json.data;
      const parsed = validatePayload(ParametrosSimulacaoSchema, raw, 'simular-presumido');
      if (!parsed.success) return parsed.response;
      const result = simularPresumido(parsed.data as Parameters<typeof simularPresumido>[0]);
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (e) {
      // etapa 201: o detalhe cru fica no log; a tela recebe frase estavel em PT-BR.
      log.error('falha na simulacao', { error_message: mensagemErro(e) });
      return createErrorResponse(
        'Nao foi possivel concluir a simulacao do presumido. Tente novamente.',
        500,
        undefined,
        req
      );
    }
  })
);
