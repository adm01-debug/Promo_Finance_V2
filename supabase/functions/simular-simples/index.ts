import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { simularSimples } from '../_shared/tributario-logic.ts';
import {
  corsHeaders,
  validatePayload,
  createErrorResponse,
  SimularSimplesRpcSchema,
  parseJsonBody,
} from '../_shared/validation.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro } from '../_shared/erros.ts';

const log = createLogger('simular-simples');

serve(
  withEdgeObservability('simular-simples', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

    try {
      const guard = await exigirUsuario(req);
      if (!guard.ok) return guard.resposta;

      const __json = await parseJsonBody(req, 'simular-simples');
      if (!__json.success) return __json.response;
      const raw = __json.data;
      const parsed = validatePayload(SimularSimplesRpcSchema, raw, 'simular-simples');
      if (!parsed.success) return parsed.response;
      const { faturamentoAnual, rbt12, folha12m, percentualServicos } = parsed.data;
      const hoje = new Date();
      const result = simularSimples(
        {
          faturamentoAnual,
          faturamentoMensal: rbt12
            ? [{ ano: hoje.getFullYear(), mes: hoje.getMonth(), receita_bruta: rbt12 }]
            : [],
          folhaAnual: folha12m ?? undefined,
          percentualServicos: percentualServicos ?? undefined,
          margemLucro: 15,
        } as Parameters<typeof simularSimples>[0],
        hoje.getFullYear(),
        hoje.getMonth() + 1
      );

      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (e) {
      // etapa 201: o detalhe cru fica no log; a tela recebe frase estavel em PT-BR.
      log.error('falha na simulacao', { error_message: mensagemErro(e) });
      return createErrorResponse(
        'Nao foi possivel concluir a simulacao do Simples Nacional. Tente novamente.',
        500,
        undefined,
        req
      );
    }
  })
);
