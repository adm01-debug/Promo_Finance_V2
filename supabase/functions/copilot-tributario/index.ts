// Edge: copilot-tributario — chat IA streaming SSE com tool calling
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { createLogger } from '../_shared/observability.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { corsHeadersPara } from '../_shared/cors.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';
import { exigirVinculoEmpresa } from '../_shared/auth-guard.ts';
import { withTimeout } from '../_shared/resilience.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limit.ts';

// `withTimeout` só cobre conexão/headers: o clearTimeout dispara quando o
// fetch resolve, antes de o stream começar a fluir (não corta a resposta).
const AI_FETCH_TIMEOUT_MS = 15000;
const CopilotTributarioBodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant']),
        content: z.string().max(20000),
      })
    )
    .min(1)
    .max(50),
  empresa_id: z.string().uuid().optional(),
});

const SYSTEM_PROMPT = `Você é o **Copilot Tributário Lovable**, especialista sênior em:
- Reforma Tributária brasileira (EC 132/23, LC 214/25)
- Novos tributos: CBS (Contribuição sobre Bens e Serviços), IBS (Imposto sobre Bens e Serviços), IS (Imposto Seletivo)
- Tributos residuais (PIS, COFINS, ICMS, ISS) durante transição 2026-2032
- Regimes: Simples Nacional, Lucro Presumido, Lucro Real
- Lei 15.270/25 (IRPFM/dividendos), apuração mensal/trimestral

Responda SEMPRE em português, com:
- Linguagem clara e profissional, sem jargão excessivo
- Números formatados em R$ (separador BR)
- Citações de base legal quando relevante
- Markdown leve (negrito, listas, código quando útil)
- Recomendações práticas e acionáveis

Se o usuário pedir cálculo específico, use as ferramentas disponíveis.
Se faltar contexto, peça apenas o essencial.`;

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

Deno.serve(
  withEdgeObservability('copilot-tributario', async (req: Request) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
    const log = createLogger('copilot-tributario', getRequestId(req));
    const t0 = Date.now();

    try {
      // Auth manual
      const authHeader = req.headers.get('authorization');
      if (!authHeader) {
        return problem(req, 'UNAUTHORIZED', 'Não autorizado');
      }

      const supaUrl = Deno.env.get('SUPABASE_URL')!;
      const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const userClient = createClient(supaUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userRes } = await userClient.auth.getUser();
      const user = userRes?.user;
      if (!user) {
        return problem(req, 'UNAUTHORIZED', 'Sessão inválida');
      }

      // RBAC
      const admin = createClient(supaUrl, serviceKey);
      const { data: roleData } = await admin
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('is_active', true);
      const roles = (roleData ?? []).map((r) => r.role);
      const allowed = roles.some((r) => ['admin', 'financeiro', 'visualizador'].includes(r));
      if (!allowed) {
        log.warn('rbac_denied', { context: { userId: user.id, roles } });
        await log.flush();
        return problem(req, 'FORBIDDEN', 'Sem permissão');
      }

      // E-220: a chamada ao Lovable AI Gateway tem custo por requisição. O teto
      // fica depois da auth/RBAC e antes do parse, igual em copilot-global.
      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
      const rl = await checkRateLimit(admin, {
        endpoint: 'copilot-tributario',
        ip,
        limit: 60,
        windowSeconds: 60,
        userAgent: req.headers.get('user-agent'),
        failureMode: 'closed',
      });
      if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

      const rawBody = await req.json().catch(() => ({}));
      const validation = await validateContract(CopilotTributarioBodySchema, rawBody, req);
      if (!validation.success) return validation.response;
      const messages = validation.data.messages;

      // O empresa_id do corpo é só uma declaração: quem prova o vínculo é a guarda.
      // Usamos sempre o valor validado por ela, nunca o cru.
      let empresaId = validation.data.empresa_id;
      if (empresaId) {
        const guard = await exigirVinculoEmpresa(user.id, empresaId, req);
        if (!guard.ok) return guard.resposta;
        empresaId = guard.dados.empresaId;
      }

      // Contexto rico opcional
      let contextoSistema = '';
      if (empresaId) {
        // Leitura com a sessão do chamador: a RLS decide o que ele pode ver.
        const { data: empresa } = await userClient
          .from('empresas')
          .select('razao_social, regime_tributario, cnpj')
          .eq('id', empresaId)
          .maybeSingle();
        if (empresa) {
          contextoSistema = `\n\n**Contexto da empresa atual:**\n- Razão social: ${empresa.razao_social}\n- CNPJ: ${empresa.cnpj ?? 'n/d'}\n- Regime: ${empresa.regime_tributario ?? 'n/d'}`;
        }
      }

      const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
      if (!OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY ausente');

      const aiResp = await withTimeout(
        (signal) =>
          fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${OPENROUTER_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'google/gemini-3-flash-preview',
              stream: true,
              messages: [{ role: 'system', content: SYSTEM_PROMPT + contextoSistema }, ...messages],
            }),
            signal,
          }),
        AI_FETCH_TIMEOUT_MS
      );

      if (!aiResp.ok) {
        if (aiResp.status === 429) {
          log.warn('rate_limit', { status_code: 429 });
          await log.flush();
          return problem(
            req,
            'RATE_LIMITED',
            'Limite de requisições atingido. Tente em alguns segundos.'
          );
        }
        if (aiResp.status === 402) {
          log.warn('credits_exhausted', { status_code: 402 });
          await log.flush();
          return problem(
            req,
            'UPSTREAM_ERROR',
            'Créditos Lovable AI esgotados. Adicione fundos na Workspace.',
            undefined,
            undefined,
            402
          );
        }
        const txt = await aiResp.text();
        log.error('gateway_error', {
          status_code: aiResp.status,
          error_message: txt.slice(0, 500),
        });
        await log.flush();
        return problem(req, 'INTERNAL', 'Erro no gateway de IA');
      }

      log.info('stream_started', { duration_ms: Date.now() - t0 });
      // Flush log assíncrono — não bloqueia stream
      log.flush().catch(() => {});

      return new Response(aiResp.body, {
        headers: { ...corsHeaders, 'Content-Type': 'text/event-stream' },
      });
    } catch (e) {
      log.error('exception', { error_message: e instanceof Error ? e.message : String(e) });
      await log.flush();
      return problem(req, 'INTERNAL', 'Erro interno');
    }
  })
);
