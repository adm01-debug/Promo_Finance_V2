import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  CategorizarDespesaSchema,
  corsHeaders,
  validatePayload,
  createErrorResponse,
} from '../_shared/validation.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';
const log = createLogger('categorizar-despesa');

// E-157: lista vazia é falha de schema (422 com `fields`), não checagem manual
// depois do parse.
const CategorizarDespesaNaoVazia = CategorizarDespesaSchema.extend({
  despesas: CategorizarDespesaSchema.shape.despesas.min(1, 'Nenhuma despesa fornecida'),
});

interface Despesa {
  id?: string;
  descricao: string;
  valor: number;
  fornecedor_nome?: string;
  data_vencimento?: string;
}

interface CategoriaDetectada {
  categoria: string;
  subcategoria?: string;
  confianca: number;
  centro_custo_sugerido?: string;
  tags?: string[];
  descricao_padronizada?: string;
}

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const guard = await exigirUsuario(req);
  if (!guard.ok) return guard.resposta;

  try {
    // Rate limit: 30 req/min por IP (endpoint de IA com custo)
    const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (supabaseUrl && serviceRoleKey) {
      const supa = createClient(supabaseUrl, serviceRoleKey);
      const rl = await checkRateLimit(supa, {
        endpoint: 'categorizar-despesa',
        ip,
        limit: 30,
        windowSeconds: 60,
        userAgent: req.headers.get('user-agent'),
      });
      if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);
    }

    const rawBody = await req.json();
    const validation = validatePayload(
      CategorizarDespesaNaoVazia,
      rawBody,
      'categorizar-despesa',
      req
    );
    if (!validation.success) {
      return validation.response;
    }
    const { despesas } = validation.data;

    const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
    if (!OPENROUTER_API_KEY) {
      throw new Error('OPENROUTER_API_KEY não configurada');
    }

    // Preparar prompt para categorização
    const despesasTexto = despesas
      .map(
        (d, i) =>
          `${i + 1}. Descrição: "${d.descricao}", Valor: R$ ${d.valor.toFixed(2)}, Fornecedor: "${d.fornecedor_nome || 'Não informado'}"`
      )
      .join('\n');

    const systemPrompt = `Você é um especialista em categorização de despesas empresariais no Brasil.
Sua tarefa é analisar despesas e categorizá-las de forma precisa.

Categorias disponíveis:
1. Pessoal: Salários, benefícios, encargos, treinamentos
2. Operacional: Aluguel, energia, água, internet, telefone, manutenção
3. Materiais: Matéria-prima, material de escritório, limpeza
4. Marketing: Publicidade, brindes, eventos, comissões
5. Impostos: Federais, estaduais, municipais, taxas bancárias
6. Financeiro: Juros, multas, tarifas, IOF
7. TI: Software, hardware, serviços de TI, cloud
8. Jurídico: Honorários, taxas cartoriais, certidões
9. Transporte: Combustível, frete, pedágios, manutenção veicular
10. Outros: Diversos

Para cada despesa, retorne um objeto JSON com:
- categoria: nome da categoria
- subcategoria: subcategoria específica
- confianca: número de 0 a 1 indicando certeza
- centro_custo_sugerido: sugestão de centro de custo
- tags: array de tags relevantes
- descricao_padronizada: versão padronizada da descrição`;

    const userPrompt = `Categorize as seguintes despesas e retorne APENAS um array JSON válido com as categorizações:

${despesasTexto}

Responda APENAS com o array JSON, sem texto adicional.`;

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
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.3,
        }),
      }
    );

    if (!aiResp.ok) {
      const errorText = aiText;
      log.error('Erro na API de IA:', {
        error_message: mensagemErro(errorText),
        context: contextoErro(errorText),
      });
      throw new Error(`Erro na API de IA: ${aiResp.status}`);
    }

    const aiResponse = JSON.parse(aiText);
    const content = aiResponse.choices?.[0]?.message?.content || '';

    log.info('Resposta da IA:', { context: { args: [content] } });

    // Extrair JSON da resposta
    let categorias: CategoriaDetectada[] = [];

    try {
      // Tentar extrair JSON do conteúdo
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        categorias = JSON.parse(jsonMatch[0]);
      } else {
        // Fallback: tentar parse direto
        categorias = JSON.parse(content);
      }
    } catch (parseError) {
      log.error('Erro ao parsear resposta da IA:', {
        error_message: mensagemErro(parseError),
        context: contextoErro(parseError),
      });
      // Fallback: categorização básica
      categorias = despesas.map((d) => ({
        categoria: 'Outros',
        subcategoria: 'Diversos',
        confianca: 0.5,
        tags: [],
        descricao_padronizada: d.descricao,
      }));
    }

    return new Response(JSON.stringify({ categorias, success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    log.error('Erro ao categorizar despesas:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });
    const errorMessage = error instanceof Error ? error.message : 'Erro interno';
    return problem(req, 'INTERNAL', errorMessage);
  }
};

if (import.meta.main) {
  serve(
    withEdgeObservability('categorizar-despesa', async (req) => {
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
