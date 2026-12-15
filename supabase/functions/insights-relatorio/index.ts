import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';
import { z } from '../_shared/zod.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { erros, problem } from '../_shared/http-errors.ts';
const log = createLogger('insights-relatorio');

const InsightsRelatorioBodySchema = z.object({
  dados: z.unknown(),
  contexto: z.string().max(500).optional(),
});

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
        endpoint: 'insights-relatorio',
        ip,
        limit: 30,
        windowSeconds: 60,
        userAgent: req.headers.get('user-agent'),
      });
      if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);
    }

    const rawBody = await req.json().catch(() => ({}));
    const validation = await validateContract(InsightsRelatorioBodySchema, rawBody, req);
    if (!validation.success) return validation.response;
    const { dados, contexto } = validation.data;
    const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
    if (!OPENROUTER_API_KEY) return erros.segredoAusente(req, 'OPENROUTER_API_KEY');

    const prompt = `Você é um CFO especialista em análise financeira para empresas de eventos. Analise os dados abaixo e forneça insights acionáveis em português brasileiro.

CONTEXTO: ${contexto || 'Análise geral do período'}

DADOS FINANCEIROS:
${JSON.stringify(dados, null, 2)}

Responda EXCLUSIVAMENTE com um JSON válido no seguinte formato (sem markdown, sem código):
{
  "resumo": "Resumo executivo em 2 frases",
  "score": 0-100 (saúde financeira),
  "insights": [
    {
      "tipo": "alerta|oportunidade|recomendacao",
      "titulo": "Título curto",
      "descricao": "Descrição detalhada com números",
      "impacto": "alto|medio|baixo",
      "acao": "Ação sugerida específica"
    }
  ],
  "comparativo": "Comparação com período anterior se disponível",
  "projecao": "Projeção para próximo período"
}

Forneça entre 3 e 5 insights ordenados por impacto. Seja específico com números e percentuais.`;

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
                'Você é um analista financeiro sênior. Responda sempre com JSON válido, sem markdown.',
            },
            { role: 'user', content: prompt },
          ],
        }),
      }
    );

    if (!aiResp.ok) {
      if (aiResp.status === 429) {
        return problem(
          req,
          'RATE_LIMITED',
          'Rate limit exceeded. Tente novamente em alguns segundos.'
        );
      }
      if (aiResp.status === 402) {
        return problem(
          req,
          'UPSTREAM_ERROR',
          'Créditos insuficientes. Adicione fundos em Settings > Workspace > Usage.',
          undefined,
          undefined,
          402
        );
      }
      const errorText = aiText;
      log.error('AI gateway error:', { context: { args: [aiResp.status, errorText] } });
      throw new Error(`AI gateway error: ${aiResp.status}`);
    }

    const aiData = JSON.parse(aiText);
    const content = aiData.choices?.[0]?.message?.content || '';

    // Parse JSON from response (handle potential markdown wrapping)
    let parsed;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch {
      parsed = {
        resumo: content.substring(0, 200),
        score: 50,
        insights: [
          {
            tipo: 'recomendacao',
            titulo: 'Análise disponível',
            descricao: content.substring(0, 500),
            impacto: 'medio',
            acao: 'Revisar dados',
          },
        ],
        comparativo: '',
        projecao: '',
      };
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    log.error('insights-relatorio error:', {
      error_message: mensagemErro(e),
      context: contextoErro(e),
    });
    return problem(req, 'INTERNAL', e instanceof Error ? e.message : 'Erro desconhecido');
  }
};

if (import.meta.main) {
  serve(
    withEdgeObservability('insights-relatorio', async (req) => {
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
