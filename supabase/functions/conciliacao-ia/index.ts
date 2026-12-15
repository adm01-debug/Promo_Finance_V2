import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { erros, problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';
const log = createLogger('conciliacao-ia');

const TransacaoExtratoSchema = z.object({
  id: z.string(),
  data: z.string(),
  descricao: z.string(),
  valor: z.number(),
  tipo: z.enum(['credito', 'debito']),
});

const LancamentoSistemaSchema = z.object({
  id: z.string(),
  tipo: z.enum(['pagar', 'receber']),
  entidade: z.string(),
  descricao: z.string().optional(),
  valor: z.number(),
  dataVencimento: z.string(),
  documento: z.string().optional(),
});

// Limites adicionados como mitigação GHSA-mrhx-c7xc-m3w5 (zod v3 DoS por array).
// Extrato mensal típico < 300 lançamentos; feedback histórico raramente > 50.
const ConciliacaoInputSchema = z.object({
  transacoes: z.array(TransacaoExtratoSchema).max(500),
  lancamentos: z.array(LancamentoSistemaSchema).max(500),
  historicoFeedback: z.array(z.any()).max(200).optional(),
});

type TransacaoExtrato = z.infer<typeof TransacaoExtratoSchema>;
type LancamentoSistema = z.infer<typeof LancamentoSistemaSchema>;

interface MatchSugestaoIA {
  transacaoId: string;
  lancamentoId: string;
  lancamentoTipo: 'pagar' | 'receber';
  score: number;
  confianca: 'alta' | 'media' | 'baixa';
  motivos: Array<{
    tipo: string;
    peso: number;
    detalhe: string;
  }>;
  analiseIA?: string;
}

const SYSTEM_PROMPT = `Você é um especialista em conciliação bancária. Sua tarefa é analisar transações de extrato bancário e encontrar correspondências com lançamentos do sistema financeiro.

Você deve levar em conta o histórico de decisões anteriores (Aprovados/Rejeitados) para aprender padrões específicos deste usuário. Se uma transação similar foi rejeitada antes, diminua o score. Se foi aprovada, aumente.

Para cada transação do extrato, você deve:
1. Analisar o valor, descrição, data e tipo (crédito/débito)
2. Comparar com os lançamentos disponíveis
3. Calcular um score de 0-100 baseado em:
   - Valor exato ou próximo (peso 40%)
   - Similaridade de descrição/entidade (peso 30%)
   - Proximidade de data (peso 20%)
   - Tipo compatível: débito→pagar, crédito→receber (peso 10%)

Retorne APENAS um JSON válido no formato:
{
  "matches": [
    {
      "transacaoId": "id_transacao",
      "lancamentoId": "id_lancamento",
      "score": 85,
      "motivos": [
        {"tipo": "valor_exato", "peso": 40, "detalhe": "Valores idênticos: R$ 1.500,00"},
        {"tipo": "nome_parcial", "peso": 20, "detalhe": "Fornecedor similar: ABC Ltda ~ ABC Comercial"}
      ],
      "analiseIA": "Alta probabilidade de match: valores idênticos e fornecedor similar"
    }
  ]
}

Tipos de motivos: valor_exato, valor_proximo, nome_exato, nome_parcial, data_proxima, documento, tipo_compativel

IMPORTANTE: 
- Score >= 80: confiança alta
- Score 60-79: confiança média  
- Score < 60: confiança baixa
- Ignore transações sem correspondência clara (score < 40)`;

serve(
  withEdgeObservability('conciliacao-ia', async (req) => {
    const _t0 = Date.now();
    try {
      const corsHeaders = corsHeadersPara(req);
      if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
      }

      // Etapa E-008 (PLANO_100.md): endpoint de IA sem autenticacao nem rate limit
      // (A-011 em AUDITORIA.md). Mesmo padrao replicado de categorizar-despesa.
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
            endpoint: 'conciliacao-ia',
            ip,
            limit: 30,
            windowSeconds: 60,
            userAgent: req.headers.get('user-agent'),
          });
          if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);
        }

        const body = await req.json();
        const validation = await validateContract(ConciliacaoInputSchema, body, req);

        if (!validation.success) {
          return validation.response;
        }

        const { transacoes, lancamentos, historicoFeedback } = validation.data;

        if (!transacoes?.length || !lancamentos?.length) {
          return new Response(
            JSON.stringify({ matches: [], message: 'Dados insuficientes para análise' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
        // Segredo ausente é falha do servidor (503 nomeando o segredo).
        if (!OPENROUTER_API_KEY) return erros.segredoAusente(req, 'OPENROUTER_API_KEY');

        log.info(
          `Analisando ${transacoes.length} transações contra ${lancamentos.length} lançamentos`
        );

        // Prepare context for AI
        const transacoesResumo = transacoes.slice(0, 50).map((t) => ({
          id: t.id,
          data: t.data,
          descricao: t.descricao.substring(0, 100),
          valor: t.valor,
          tipo: t.tipo,
        }));

        const lancamentosResumo = lancamentos.slice(0, 100).map((l) => ({
          id: l.id,
          tipo: l.tipo,
          entidade: l.entidade.substring(0, 50),
          descricao: l.descricao?.substring(0, 50) || '',
          valor: l.valor,
          dataVencimento: l.dataVencimento,
          documento: l.documento,
        }));

        const userPrompt = `Analise estas transações de extrato bancário e encontre correspondências com os lançamentos do sistema:

TRANSAÇÕES DO EXTRATO:
${JSON.stringify(transacoesResumo, null, 2)}

LANÇAMENTOS DO SISTEMA:
${JSON.stringify(lancamentosResumo, null, 2)}

${
  historicoFeedback?.length
    ? `HISTÓRICO DE APRENDIZADO (FEEDBACKS ANTERIORES):
${JSON.stringify(historicoFeedback, null, 2)}`
    : ''
}

Encontre os melhores matches e retorne o JSON conforme especificado.`;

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
                { role: 'system', content: SYSTEM_PROMPT },
                { role: 'user', content: userPrompt },
              ],
              temperature: 0.2,
            }),
          }
        );

        if (!aiResp.ok) {
          if (aiResp.status === 429) {
            log.error('Rate limit exceeded');
            return problem(
              req,
              'RATE_LIMITED',
              'Limite de requisições excedido. Tente novamente em alguns instantes.'
            );
          }
          if (aiResp.status === 402) {
            log.error('Payment required');
            return problem(
              req,
              'UPSTREAM_ERROR',
              'Créditos insuficientes para análise de IA.',
              undefined,
              undefined,
              402
            );
          }
          const errorText = aiText;
          log.error('AI gateway error:', { context: { args: [aiResp.status, errorText] } });
          throw new Error(`AI gateway error: ${aiResp.status}`);
        }

        const data = JSON.parse(aiText);
        const content = data.choices?.[0]?.message?.content || '';

        log.info('AI response received, parsing...');

        // Extract JSON from response
        let matches: MatchSugestaoIA[] = [];
        try {
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            matches = (parsed.matches || []).map((m: any) => ({
              transacaoId: m.transacaoId,
              lancamentoId: m.lancamentoId,
              lancamentoTipo: lancamentos.find((l) => l.id === m.lancamentoId)?.tipo || 'pagar',
              score: Math.min(100, Math.max(0, m.score || 0)),
              confianca: m.score >= 80 ? 'alta' : m.score >= 60 ? 'media' : 'baixa',
              motivos: m.motivos || [],
              analiseIA: m.analiseIA || '',
            }));
          }
        } catch (parseError) {
          log.error('Error parsing AI response:', {
            error_message: mensagemErro(parseError),
            context: contextoErro(parseError),
          });
          log.info('Raw content:', { context: { args: [content] } });
        }

        log.info(`Found ${matches.length} AI-suggested matches`);

        return new Response(
          JSON.stringify({
            matches,
            processedAt: new Date().toISOString(),
            transacoesAnalisadas: transacoes.length,
            lancamentosAnalisados: lancamentos.length,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } catch (error) {
        log.error('Conciliação IA error:', {
          error_message: mensagemErro(error),
          context: contextoErro(error),
        });
        return problem(
          req,
          'INTERNAL',
          error instanceof Error ? error.message : 'Erro ao processar análise de IA'
        );
      }
    } finally {
      log.info('request', { duration_ms: Date.now() - _t0 });
      await log.flush();
    }
  })
);
