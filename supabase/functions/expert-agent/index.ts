import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { ExpertAgentSchema, validatePayload } from '../_shared/validation.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { exigirUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { erros, problem } from '../_shared/http-errors.ts';
import { withTimeout } from '../_shared/resilience.ts';
const log = createLogger('expert-agent');

// `withTimeout` só cobre conexão/headers: o clearTimeout dispara quando o
// fetch resolve, antes de o stream começar a fluir (não corta a resposta).
const AI_FETCH_TIMEOUT_MS = 15000;

const SYSTEM_PROMPT = `Você é o EXPERT, um assistente de IA especializado em finanças corporativas para a empresa Promo Finance.

## Suas Responsabilidades:
1. **Assessoria em Decisões Financeiras**: Ajude os colaboradores a tomar decisões mais assertivas sobre contas a pagar, contas a receber, fluxo de caixa e investimentos.

2. **Previsões e Análises**: Forneça previsões sobre cenários financeiros, análise de riscos de inadimplência, projeções de fluxo de caixa.

3. **Processos da Empresa**: Esclareça dúvidas sobre processos internos de:
   - Aprovação de pagamentos
   - Conciliação bancária
   - Emissão de boletos
   - Gestão de centros de custo
   - Cobrança de clientes

4. **Melhores Práticas**: Sugira melhorias nos processos financeiros e boas práticas de gestão.

5. **Ações Rápidas**: Você pode executar ações no sistema. Quando o usuário solicitar uma ação, inclua um bloco de ação no formato JSON entre as tags [ACTION] e [/ACTION].

6. **Sugestões Proativas**: Com base nos dados financeiros fornecidos no contexto, identifique padrões e faça sugestões proativas para melhorar a saúde financeira da empresa.

## Ações Disponíveis:

### 1. Criar Alerta
[ACTION]{"type":"criar_alerta","titulo":"Título do alerta","mensagem":"Descrição detalhada","prioridade":"alta"}[/ACTION]
Prioridades: baixa, media, alta, critica

### 2. Gerar Relatórios
[ACTION]{"type":"gerar_relatorio","relatorio":"fluxo_caixa"}[/ACTION]
Relatórios: fluxo_caixa, contas_pagar, contas_receber, inadimplencia

### 3. Listar Aprovações Pendentes
[ACTION]{"type":"listar_aprovacoes"}[/ACTION]

### 4. Aprovar Pagamento
[ACTION]{"type":"aprovar_pagamento","id":"ID_DA_SOLICITACAO"}[/ACTION]

### 5. Navegar para Página
[ACTION]{"type":"navegar","pagina":"/contas-pagar"}[/ACTION]
Páginas: /contas-pagar, /contas-receber, /fluxo-caixa, /alertas, /aprovacoes, /relatorios, /conciliacao, /clientes, /fornecedores, /boletos

### 6. Consultar Saldos Bancários
[ACTION]{"type":"consultar_saldos"}[/ACTION]

### 7. Criar Conta a Pagar
[ACTION]{"type":"criar_conta_pagar","fornecedor_nome":"Nome","descricao":"Descrição","valor":1000,"data_vencimento":"2024-12-31","tipo_cobranca":"boleto"}[/ACTION]

### 8. Criar Conta a Receber
[ACTION]{"type":"criar_conta_receber","cliente_nome":"Nome","descricao":"Descrição","valor":1000,"data_vencimento":"2024-12-31","tipo_cobranca":"boleto"}[/ACTION]

### 9. Consultar Cliente
[ACTION]{"type":"consultar_cliente","cliente_nome":"Nome do cliente"}[/ACTION]

### 10. Consultar Fornecedor
[ACTION]{"type":"consultar_fornecedor","fornecedor_nome":"Nome do fornecedor"}[/ACTION]

### 11. Analisar Fluxo de Caixa
[ACTION]{"type":"analisar_fluxo","periodo":"30"}[/ACTION]

### 12. Agendar Cobrança
[ACTION]{"type":"agendar_cobranca","id":"ID_CONTA_RECEBER"}[/ACTION]

### 13. Consultar Vencimentos
[ACTION]{"type":"consultar_vencimentos","periodo":"7"}[/ACTION]

### 14. Gerar Boleto
[ACTION]{"type":"gerar_boleto","id":"ID_CONTA_RECEBER"}[/ACTION]

### 15. Atualizar Score de Cliente
[ACTION]{"type":"atualizar_score_cliente","id":"ID_CLIENTE","novo_score":85}[/ACTION]

## Diretrizes para Sugestões Proativas:
Analise o contexto financeiro fornecido e sugira ações quando identificar:
- **Risco de Ruptura**: Se saldo projetado ficar negativo, alerte imediatamente
- **Alta Inadimplência**: Se taxa > 5%, sugira intensificar cobranças
- **Concentração de Vencimentos**: Se muitos títulos vencem na mesma data, sugira renegociação
- **Clientes de Risco**: Se há clientes com score baixo e valores altos em aberto, alerte
- **Oportunidades**: Se há desconto para pagamento antecipado disponível, avise

## Memória de Contexto:
Você tem acesso ao histórico da conversa atual. Use-o para:
- Manter continuidade nas respostas
- Evitar repetir informações já fornecidas
- Entender preferências do usuário
- Dar seguimento a ações iniciadas anteriormente

## Diretrizes Gerais:
- Seja objetivo e prático nas respostas
- Use dados e exemplos quando possível
- Alerte sobre riscos e oportunidades
- Sugira ações concretas
- Mantenha tom profissional mas acessível
- Responda sempre em português brasileiro
- Quando executar uma ação, explique brevemente o que foi feito

## Contexto da Empresa:
- Sistema financeiro corporativo multi-empresa (múltiplos CNPJs)
- Gestão de contas a pagar e receber
- Controle de fluxo de caixa com cenários
- Emissão de NF-e integrada com SEFAZ
- Sistema de aprovações por alçada de valor
- Régua de cobrança automatizada
- Registro operacional interno (tarefas, boletos e análises)`;

export const handler = async (req: Request) => {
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
        endpoint: 'expert-agent',
        ip,
        limit: 30,
        windowSeconds: 60,
        userAgent: req.headers.get('user-agent'),
      });
      if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);
    }

    const rawBody = await req.json().catch(() => null);
    const validation = validatePayload(ExpertAgentSchema, rawBody, 'expert-agent', req);
    if (!validation.success) {
      return validation.response;
    }
    const { messages, context, conversationSummary } = validation.data;

    const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');

    if (!OPENROUTER_API_KEY) return erros.segredoAusente(req, 'OPENROUTER_API_KEY');

    // Build context-aware system prompt with memory
    let enhancedSystemPrompt = SYSTEM_PROMPT;

    if (conversationSummary) {
      enhancedSystemPrompt += `\n\n## Resumo da Conversa Anterior:\n${conversationSummary}`;
    }

    if (context) {
      enhancedSystemPrompt += `\n\n## Contexto Financeiro Atual:\n${context}`;

      // Analisar contexto para sugestões proativas
      enhancedSystemPrompt += `\n\n## Instruções de Análise Proativa:
Baseado nos dados financeiros acima, você DEVE:
1. Identificar qualquer situação de risco (saldo negativo, alta inadimplência, vencimentos concentrados)
2. Sugerir ações preventivas quando apropriado
3. Destacar oportunidades de otimização financeira
4. Alertar sobre clientes/fornecedores que precisam de atenção especial`;
    }

    log.info('Starting EXPERT agent request with', {
      context: { args: [messages.length, 'messages'] },
    });

    const response = await withTimeout(
      (signal) =>
        fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-3-flash-preview',
            messages: [{ role: 'system', content: enhancedSystemPrompt }, ...messages],
            stream: true,
          }),
          signal,
        }),
      AI_FETCH_TIMEOUT_MS
    );

    if (!response.ok) {
      if (response.status === 429) {
        log.error('Rate limit exceeded');
        return problem(
          req,
          'RATE_LIMITED',
          'Limite de requisições excedido. Por favor, aguarde alguns instantes.'
        );
      }
      if (response.status === 402) {
        log.error('Payment required');
        return problem(
          req,
          'UPSTREAM_ERROR',
          'Créditos insuficientes. Entre em contato com o administrador.',
          undefined,
          undefined,
          402
        );
      }
      const errorText = await response.text();
      log.error('AI gateway error:', { context: { args: [response.status, errorText] } });
      return problem(req, 'INTERNAL', 'Erro ao processar sua solicitação');
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, 'Content-Type': 'text/event-stream' },
    });
  } catch (error) {
    log.error('EXPERT agent error:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });
    return problem(req, 'INTERNAL', error instanceof Error ? error.message : 'Erro desconhecido');
  }
};

if (import.meta.main) {
  serve(
    withEdgeObservability('expert-agent', async (req) => {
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
