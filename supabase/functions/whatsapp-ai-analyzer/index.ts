import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { exigirInternaOuUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem, erros } from '../_shared/http-errors.ts';
import { IA_CHAT_URL, IA_PADRAO } from '../_shared/ia.ts';
import { depsServicoPadrao, type DepsServico } from '../_shared/handler-deps.ts';

const WhatsappAnalyzerBodySchema = z.object({
  record: z.object({
    id: z.union([z.string(), z.number()]),
    mensagem: z.string().min(1).max(4096),
  }),
});

/**
 * Vínculo do usuário com a empresa do registro. Injetado para o teste exercitar
 * o caminho de usuário sem montar o Supabase de serviço.
 */
type VerificarVinculo = typeof import('../_shared/auth-guard.ts').exigirVinculoEmpresa;
type Autorizar = (
  req: Request
) => Promise<Awaited<ReturnType<typeof import('../_shared/auth-guard.ts').exigirInternaOuUsuario>>>;

export interface DepsAnalise extends DepsServico {
  /** Autenticação da chamada; injetada para o teste exercitar os dois caminhos. */
  autorizar: Autorizar;
  verificarVinculo: VerificarVinculo;
  fetch: typeof fetch;
}

export function createHandler(deps: DepsAnalise = depsPadrao()) {
  return async (req: Request): Promise<Response> => {
    const corsHeaders = corsHeadersPara(req);

    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    try {
      // Antes esta função era um proxy aberto para o gateway de IA com client
      // service-role: qualquer JWT válido do app a invocava e gastava a chave
      // (docs/auditoria/AUDITORIA_PENDENCIAS_DOCS_2026-12-05.md, etapa 048).
      // `exigirChamadaInterna` aceita a service_role key, então webhooks de
      // banco continuam funcionando sem header novo.
      const guard = await deps.autorizar(req);
      if (!guard.ok) return guard.resposta;

      const supabaseClient = deps.supabase();

      // STEP 36: só a chamada de usuário é limitada; a interna roda por evento.
      if (guard.dados.origem === 'usuario') {
        const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
        const { checkRateLimit, rateLimitResponse } = await import('../_shared/rate-limit.ts');
        const rl = await checkRateLimit(supabaseClient, {
          endpoint: 'whatsapp-ai-analyzer',
          ip,
          limit: 10,
          windowSeconds: 60,
          userAgent: req.headers.get('user-agent'),
        });
        if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);
      }

      const rawBody = await req.json().catch(() => ({}));
      const validation = await validateContract(WhatsappAnalyzerBodySchema, rawBody, req);
      if (!validation.success) return validation.response;
      const { id, mensagem } = validation.data.record;

      // SEG-02: o UPDATE roda com service_role, que ignora RLS. Sem conferir a
      // empresa do registro, qualquer usuário logado sobrescrevia a análise de
      // outro tenant. Usuário só alcança registro de empresa vinculada a ele;
      // chamada interna (service_role/cron) mantém o comportamento anterior.
      const filtroEmpresas: string[] = [];
      const usuarioId = guard.dados.userId;
      if (guard.dados.origem === 'usuario' && usuarioId) {
        const { data: registro, error: erroRegistro } = await supabaseClient
          .from('historico_cobranca_whatsapp')
          .select('id, empresa_id')
          .eq('id', id)
          .maybeSingle();
        if (erroRegistro) throw erroRegistro;
        if (!registro) {
          return problem(req, 'NOT_FOUND', 'Registro de cobrança não encontrado.');
        }
        // empresa_id nulo é registro sem tenant declarado: ninguém reivindica.
        const empresaDoRegistro = registro.empresa_id as string | null;
        if (!empresaDoRegistro) {
          return problem(req, 'FORBIDDEN', 'Registro sem empresa vinculada.');
        }
        const vinculo = await deps.verificarVinculo(usuarioId, empresaDoRegistro, req);
        if (!vinculo.ok) return vinculo.resposta;
        filtroEmpresas.push(...vinculo.dados.empresaIds);
      }

      // Provedor único de IA do repositório (`_shared/ia.ts`). Antes daqui a
      // chamada ia para api.openai.com com o identificador de modelo do
      // OpenRouter ('openai/gpt-4o-mini') e a chave OPENAI_API_KEY, que não
      // está entre os secrets usados pelas edges: toda análise de resposta de
      // cobrança morria em 401.
      const iaApiKey = deps.env('DEEPSEEK_API_KEY');
      if (!iaApiKey) return erros.segredoAusente(req, 'DEEPSEEK_API_KEY');

      // Call AI Gateway (OpenAI)
      const prompt = `Analise a seguinte mensagem de cobrança enviada via WhatsApp para um cliente inadimplente e forneça um JSON com:
    1. sentimento: (positivo, neutro, negativo, agressivo)
    2. resumo: Um resumo curto (máx 100 caracteres) da intenção da mensagem.
    3. proxima_acao: Uma sugestão de próxima etapa (ex: "Aguardar 24h", "Ligar para o financeiro", "Enviar para protesto").

    Mensagem: "${mensagem}"

    Retorne APENAS o JSON no formato:
    {"sentimento": "...", "resumo": "...", "proxima_acao": "..."}`;

      const aiResponse = await deps.fetch(IA_CHAT_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${iaApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...IA_PADRAO,
          messages: [
            {
              role: 'system',
              content:
                'Você é um assistente especialista em recuperação de crédito e análise de comunicação de cobrança.',
            },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
        }),
      });

      const aiData = await aiResponse.json();
      const content = aiData.choices[0].message.content;
      const insights = JSON.parse(content.replace(/```json|```/g, ''));

      // Update the record in Supabase
      let updateQuery = supabaseClient
        .from('historico_cobranca_whatsapp')
        .update({
          ia_sentimento: insights.sentimento,
          ia_resumo: insights.resumo,
          ia_proxima_acao: insights.proxima_acao,
        })
        .eq('id', id);
      // Cinto e suspensórios: se a empresa do registro mudasse entre o SELECT e
      // o UPDATE, nenhuma linha é atingida em vez de gravar em outro tenant.
      if (filtroEmpresas.length > 0) updateQuery = updateQuery.in('empresa_id', filtroEmpresas);

      const { data: atualizados, error: updateError } = await updateQuery.select('id');
      if (updateError) throw updateError;
      if (!atualizados || atualizados.length === 0) {
        return problem(req, 'CONFLICT', 'Registro de cobrança alterado durante a análise.');
      }

      return new Response(JSON.stringify({ success: true, insights }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    } catch (error) {
      return problem(req, 'INTERNAL', (error as Error).message);
    }
  };
}

function depsPadrao(): DepsAnalise {
  return {
    supabase: () =>
      createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      ) as unknown as SupabaseClient,
    env: depsServicoPadrao.env,
    autorizar: (req) => exigirInternaOuUsuario(req, 'whatsapp-ai-analyzer'),
    verificarVinculo: async (userId, empresaId, req) => {
      const { exigirVinculoEmpresa } = await import('../_shared/auth-guard.ts');
      return exigirVinculoEmpresa(userId, empresaId, req);
    },
    fetch: (...args) => fetch(...args),
  };
}

export const handler = createHandler();

if (import.meta.main) {
  Deno.serve(withEdgeObservability('whatsapp-ai-analyzer', handler));
}
