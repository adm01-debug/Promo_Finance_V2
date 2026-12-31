import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { CalculoIvaSchema, validatePayload, parseJsonBody } from '../_shared/validation.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { CRONOGRAMA_IBS_CBS } from '../_shared/cronograma-ibs-cbs.ts';

serve(
  withEdgeObservability('calculo-iva', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

    try {
      const guard = await exigirUsuario(req);
      if (!guard.ok) return guard.resposta;

      const corpo = await parseJsonBody(req, 'calculo-iva');
      if (!corpo.success) return corpo.response;
      const rawBody = corpo.data;
      const validation = validatePayload(CalculoIvaSchema, rawBody, 'calculo-iva');
      if (!validation.success) {
        return validation.response;
      }
      const { faturamentoAnual, ano, setor = 'geral' } = validation.data;

      const config =
        CRONOGRAMA_IBS_CBS.find((c) => c.ano === (ano || 2026)) || CRONOGRAMA_IBS_CBS[0];

      // Redutores setoriais (exemplo simplificado)
      let redutor = 1.0;
      if (['saude', 'educacao', 'servicos_limpeza'].includes(setor)) redutor = 0.4;
      if (['agro'].includes(setor)) redutor = 0.0; // Isento ou alíquota zero dependendo do caso

      const cbs = faturamentoAnual * (config.cbs / 100) * redutor;
      const ibs = faturamentoAnual * (config.ibs / 100) * redutor;
      const totalIVA = cbs + ibs;

      return new Response(
        JSON.stringify({
          ano: config.ano,
          cbs,
          ibs,
          totalIVA,
          cargaEfetiva: (totalIVA / faturamentoAnual) * 100,
          config: {
            aliq_cbs: config.cbs * redutor,
            aliq_ibs: config.ibs * redutor,
            redutor_setorial: (1 - redutor) * 100,
          },
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    } catch (e) {
      return problem(req, 'INTERNAL', e.message);
    }
  })
);
