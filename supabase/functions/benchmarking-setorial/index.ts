import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  BenchmarkingSetorialSchema,
  corsHeaders,
  validatePayload,
  createErrorResponse,
  parseJsonBody,
} from '../_shared/validation.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { erros, problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';
const log = createLogger('benchmarking-setorial');

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const guard = await exigirUsuario(req);
  if (!guard.ok) return guard.resposta;

  try {
    // Rate limit: 30 req/min por IP (endpoint IA)
    const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (supabaseUrl && serviceRoleKey) {
      const supa = createClient(supabaseUrl, serviceRoleKey);
      const rl = await checkRateLimit(supa, {
        endpoint: 'benchmarking-setorial',
        ip,
        limit: 30,
        windowSeconds: 60,
        userAgent: req.headers.get('user-agent'),
      });
      if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);
    }

    const __json = await parseJsonBody(req, 'benchmarking-setorial');
    if (!__json.success) return __json.response;
    const rawBody = __json.data;
    const validation = validatePayload(
      BenchmarkingSetorialSchema,
      rawBody,
      'benchmarking-setorial'
    );
    if (!validation.success) {
      return validation.response;
    }
    const { metricas, setor } = validation.data;

    const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
    if (!OPENROUTER_API_KEY) return erros.segredoAusente(req, 'OPENROUTER_API_KEY');

    const prompt = `Você é um consultor financeiro especialista no setor de "${
      setor || 'Eventos e Produção'
    }".

Analise as métricas da empresa abaixo e compare com benchmarks do setor. Forneça uma análise completa.

MÉTRICAS DA EMPRESA:
${JSON.stringify(metricas, null, 2)}

Responda EXCLUSIVAMENTE com JSON válido (sem markdown):
{
  "score_geral": 0-100,
  "posicao_mercado": "acima_media|na_media|abaixo_media",
  "benchmarks": [
    {
      "metrica": "Nome da métrica",
      "valor_empresa": "valor formatado",
      "media_setor": "valor médio do setor",
      "melhor_setor": "top 25% do setor",
      "posicao": "acima|na_media|abaixo",
      "diferenca_percentual": numero,
      "recomendacao": "Ação específica para melhorar"
    }
  ],
  "pontos_fortes": ["lista de 2-3 pontos fortes"],
  "pontos_fracos": ["lista de 2-3 pontos de melhoria"],
  "oportunidades": [
    {
      "titulo": "Oportunidade identificada",
      "descricao": "Detalhes com números",
      "impacto_estimado": "R$ estimativa ou % melhoria",
      "prazo": "curto|medio|longo"
    }
  ],
  "tendencias_setor": ["2-3 tendências relevantes do setor de eventos"],
  "resumo_executivo": "Parágrafo com análise consolidada"
}

Use referências reais do mercado brasileiro de eventos. Métricas importantes:
- Margem operacional (média setor eventos: 12-18%)
- Índice de inadimplência (aceitável: até 5%)
- Prazo médio recebimento vs pagamento
- Custos fixos vs variáveis
- Taxa de recorrência de clientes
- Ticket médio por evento`;

    const { response: aiResp, text: aiText } = await fetchComTimeout(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-3-flash-preview',
          messages: [
            {
              role: 'system',
              content:
                'Você é um analista financeiro sênior especializado em benchmarking setorial. Responda sempre com JSON válido.',
            },
            { role: 'user', content: prompt },
          ],
        }),
      }
    );

    if (!aiResp.ok) {
      if (aiResp.status === 429) {
        return problem(req, 'RATE_LIMITED', 'Rate limit. Tente novamente em alguns segundos.');
      }
      if (aiResp.status === 402) {
        return problem(req, 'UPSTREAM_ERROR', 'Créditos insuficientes.', undefined, undefined, 402);
      }
      throw new Error(`AI gateway error: ${aiResp.status}`);
    }

    const aiData = JSON.parse(aiText);
    const content = aiData.choices?.[0]?.message?.content || '';

    let parsed;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch {
      parsed = {
        score_geral: 50,
        resumo_executivo: content.substring(0, 500),
        benchmarks: [],
        pontos_fortes: [],
        pontos_fracos: [],
        oportunidades: [],
        tendencias_setor: [],
      };
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    log.error('benchmarking error:', { error_message: mensagemErro(e), context: contextoErro(e) });
    return problem(req, 'INTERNAL', e instanceof Error ? e.message : 'Erro');
  }
};

if (import.meta.main) {
  serve(
    withEdgeObservability('benchmarking-setorial', async (req) => {
      const _t0 = Date.now();
      try {
        return await handler(req);
      } finally {
        log.info('request', { duration_ms: Date.now() - _t0 });
        await log.flush();
      }
    })
  );
}
