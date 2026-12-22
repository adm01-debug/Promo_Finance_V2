// Edge: copilot-global
// Assistente IA contextual para todas as páginas. SSE streaming via Lovable AI Gateway.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';
import { erros, problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';
const log = createLogger('copilot-global');

const CopilotGlobalBodySchema = z.object({
  contexto_pagina: z.string().max(64).optional(),
  // N-199: recorte de empresa vindo do escopo do usuario (RLS segue mandando).
  empresa_id: z.string().uuid().optional().nullable(),
  messages: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant', 'tool']),
        content: z.string().max(20000).optional(),
        tool_call_id: z.string().optional(),
        tool_calls: z.array(z.unknown()).optional(),
      })
    )
    .max(50)
    .optional(),
});

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY')!;

const ROLES_PERMITIDOS = new Set(['admin', 'financeiro', 'visualizador']);

function buildSystemPrompt(contexto: string): string {
  const base =
    'Você é o Copilot Global, um assistente IA especialista em gestão financeira e tributária brasileira. ' +
    'Responda em português, de forma concisa, com markdown leve (negrito, listas). ' +
    'Use as ferramentas disponíveis para buscar dados reais antes de responder. ' +
    'Se a pergunta exigir dados específicos da empresa, use as tools.';
  switch (contexto) {
    case 'tributario':
    case 'reforma-tributaria':
      return `${base} Você está na área TRIBUTÁRIA. Foco em CBS/IBS/IS, Reforma Tributária, LC 214/25, créditos.`;
    case 'admin':
      return `${base} Você está em ADMIN. Foco em saúde do sistema, automações, anomalias, SLO.`;
    case 'financeiro':
    default:
      return `${base} Você está em FINANCEIRO. Foco em contas a pagar/receber, fluxo de caixa, conciliação.`;
  }
}

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'consultar_kpis_financeiros',
      description: 'Retorna KPIs financeiros agregados: total a pagar, a receber, saldo bancário',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'listar_acoes_recomendadas',
      description: 'Lista as ações recomendadas pela IA (top 5 priorizadas)',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'buscar_alertas_criticos',
      description: 'Lista alertas críticos não lidos do usuário',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'consultar_health_score',
      description: 'Retorna o último health score operacional calculado',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
];

async function executeTool(name: string, sb: ReturnType<typeof createClient>, userId: string) {
  try {
    if (name === 'consultar_kpis_financeiros') {
      const [{ data: cp }, { data: cr }, { data: contas }] = await Promise.all([
        sb
          .from('contas_pagar')
          .select('valor,status')
          .in('status', ['pendente', 'vencido', 'atrasado']),
        sb
          .from('contas_receber')
          .select('valor,status')
          .in('status', ['pendente', 'vencido', 'atrasado']),
        sb.from('contas_bancarias').select('saldo_atual').eq('ativo', true),
      ]);
      const totalPagar = (cp ?? []).reduce((s: number, x: any) => s + Number(x.valor || 0), 0);
      const totalReceber = (cr ?? []).reduce((s: number, x: any) => s + Number(x.valor || 0), 0);
      const saldoTotal = (contas ?? []).reduce(
        (s: number, x: any) => s + Number(x.saldo_atual || 0),
        0
      );
      return {
        totalPagar,
        totalReceber,
        saldoTotal,
        saldoLiquido: saldoTotal + totalReceber - totalPagar,
      };
    }
    if (name === 'listar_acoes_recomendadas') {
      const { data } = await sb
        .from('acoes_recomendadas')
        .select('titulo,descricao,urgencia,impacto_estimado')
        .gt('expires_at', new Date().toISOString())
        .order('ordem')
        .limit(5);
      return data ?? [];
    }
    if (name === 'buscar_alertas_criticos') {
      const { data } = await sb
        .from('alertas')
        .select('titulo,mensagem,prioridade,created_at')
        .eq('user_id', userId)
        .eq('lido', false)
        .in('prioridade', ['alta', 'critica'])
        .order('created_at', { ascending: false })
        .limit(10);
      return data ?? [];
    }
    if (name === 'consultar_health_score') {
      const { data } = await (sb as any)
        .from('health_scores_operacionais')
        .select('*')
        // health_scores_operacionais não tem `calculado_em`; a coluna de data é
        // `created_at`, e com o nome errado a consulta falhava — a ferramenta
        // respondia sempre "Nenhum health score calculado ainda"
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      return data ?? { mensagem: 'Nenhum health score calculado ainda' };
    }
    return { erro: 'tool desconhecida' };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

Deno.serve(
  withEdgeObservability('copilot-global', async (req) => {
    const _t0 = Date.now();
    try {
      const corsHeaders = corsHeadersPara(req);
      if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

      // Antes era `Deno.env.get('OPENROUTER_API_KEY')!`: sem o secret o header saía
      // `Bearer undefined`, o gateway respondia 401 e a edge devolvia 500.
      if (!OPENROUTER_API_KEY) return erros.segredoAusente(req, 'OPENROUTER_API_KEY');

      try {
        const auth = req.headers.get('Authorization') ?? '';
        const token = auth.replace('Bearer ', '');
        if (!token)
          return problem(
            req,
            'UNAUTHORIZED',
            'no auth',
            undefined,
            undefined,
            undefined,
            corsHeaders
          );

        const sbUser = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          global: { headers: { Authorization: auth } },
        });
        const { data: userData } = await sbUser.auth.getUser(token);
        if (!userData?.user)
          return problem(
            req,
            'UNAUTHORIZED',
            'invalid auth',
            undefined,
            undefined,
            undefined,
            corsHeaders
          );

        // RBAC
        const sbAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
        // Usuário pode ter múltiplos papéis ativos simultâneos (UNIQUE é
        // user_id+role, não user_id sozinho) — .maybeSingle() sem filtrar por
        // role quebrava (>1 linha) para esses usuários, negando acesso mesmo
        // com papel permitido. Filtra pelos papéis aceitos e checa existência.
        const { data: roleRows } = await sbAdmin
          .from('user_roles')
          .select('role')
          .eq('user_id', userData.user.id)
          .eq('is_active', true)
          .in('role', Array.from(ROLES_PERMITIDOS));
        if (!roleRows || roleRows.length === 0) {
          return problem(
            req,
            'FORBIDDEN',
            'forbidden',
            undefined,
            undefined,
            undefined,
            corsHeaders
          );
        }

        // Chamada ao Lovable AI Gateway tem custo por requisicao: sem teto, um
        // cliente em laco consome credito sem limite. 60/min por IP acomoda o
        // uso interativo de um escritorio atras de um mesmo NAT.
        const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
        const rl = await checkRateLimit(sbAdmin, {
          endpoint: 'copilot-global',
          ip,
          limit: 60,
          windowSeconds: 60,
          userAgent: req.headers.get('user-agent'),
          failureMode: 'closed',
        });
        if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

        const rawBody = await req.json().catch(() => ({}));
        const validation = await validateContract(CopilotGlobalBodySchema, rawBody, req);
        if (!validation.success) return validation.response;
        const body = validation.data;
        const contexto = String(body.contexto_pagina ?? 'financeiro');
        const messages = Array.isArray(body.messages) ? body.messages : [];

        const fullMessages = [
          { role: 'system', content: buildSystemPrompt(contexto) },
          ...messages,
        ];

        // Loop tool calls (até 3 iterações)
        let workingMessages = fullMessages;
        for (let iter = 0; iter < 3; iter++) {
          const { response: resp, text: respText } = await fetchComTimeout(
            'https://openrouter.ai/api/v1/chat/completions',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${OPENROUTER_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                model: 'google/gemini-3-flash-preview',
                messages: workingMessages,
                tools: TOOLS,
                stream: false,
              }),
            }
          );

          if (resp.status === 429)
            return problem(
              req,
              'RATE_LIMITED',
              'Rate limit. Tente em alguns segundos.',
              undefined,
              undefined,
              undefined,
              corsHeaders
            );
          if (resp.status === 402)
            return problem(
              req,
              'UPSTREAM_ERROR',
              'Créditos de IA esgotados.',
              undefined,
              undefined,
              402,
              corsHeaders
            );
          if (!resp.ok) {
            const t = respText;
            log.error('AI gateway:', { context: { args: [resp.status, t] } });
            return problem(
              req,
              'INTERNAL',
              'AI gateway error',
              undefined,
              undefined,
              undefined,
              corsHeaders
            );
          }

          const data = JSON.parse(respText);
          const choice = data.choices?.[0];
          const msg = choice?.message;
          if (!msg) break;

          if (msg.tool_calls?.length) {
            workingMessages = [...workingMessages, msg];
            for (const tc of msg.tool_calls) {
              // sbUser (RLS ligada ao JWT real do chamador) — nunca sbAdmin aqui:
              // as tools agregam contas_pagar/contas_receber/acoes_recomendadas/
              // health_scores_operacionais, todas escopadas por empresa via RLS;
              // service-role vazaria dados de TODAS as empresas para qualquer
              // usuário com um dos papéis permitidos.
              const result = await executeTool(tc.function.name, sbUser, userData.user.id);
              workingMessages.push({
                role: 'tool',
                tool_call_id: tc.id,
                content: JSON.stringify(result),
              });
            }
            continue; // próximo iter
          }

          // Resposta final → stream simulado em uma única mensagem
          const final = msg.content ?? '';
          const stream = new ReadableStream({
            start(controller) {
              const enc = new TextEncoder();
              const chunkSize = 40;
              for (let i = 0; i < final.length; i += chunkSize) {
                const chunk = final.slice(i, i + chunkSize);
                const sse = `data: ${JSON.stringify({ choices: [{ delta: { content: chunk } }] })}\n\n`;
                controller.enqueue(enc.encode(sse));
              }
              controller.enqueue(enc.encode('data: [DONE]\n\n'));
              controller.close();
            },
          });
          return new Response(stream, {
            headers: { ...corsHeaders, 'Content-Type': 'text/event-stream' },
          });
        }

        return problem(
          req,
          'INTERNAL',
          'tool loop excedido',
          undefined,
          undefined,
          undefined,
          corsHeaders
        );
      } catch (e) {
        log.error('copilot-global:', { error_message: mensagemErro(e), context: contextoErro(e) });
        return problem(
          req,
          'INTERNAL',
          'Erro interno do assistente. Tente novamente.',
          undefined,
          undefined,
          undefined,
          corsHeaders
        );
      }
    } finally {
      log.info('request', { duration_ms: Date.now() - _t0 });
      await log.flush();
    }
  })
);
