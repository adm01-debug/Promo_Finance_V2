import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { exigirInternaOuUsuario } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { problem } from '../_shared/http-errors.ts';

const WhatsappAnalyzerBodySchema = z.object({
  record: z.object({
    id: z.union([z.string(), z.number()]),
    mensagem: z.string().min(1).max(4096),
  }),
});

serve(
  withEdgeObservability('whatsapp-ai-analyzer', async (req) => {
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
      const guard = await exigirInternaOuUsuario(req, 'whatsapp-ai-analyzer');
      if (!guard.ok) return guard.resposta;

      const supabaseClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );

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

      // Call AI Gateway (OpenAI)
      const prompt = `Analise a seguinte mensagem de cobrança enviada via WhatsApp para um cliente inadimplente e forneça um JSON com:
    1. sentimento: (positivo, neutro, negativo, agressivo)
    2. resumo: Um resumo curto (máx 100 caracteres) da intenção da mensagem.
    3. proxima_acao: Uma sugestão de próxima etapa (ex: "Aguardar 24h", "Ligar para o financeiro", "Enviar para protesto").

    Mensagem: "${mensagem}"

    Retorne APENAS o JSON no formato:
    {"sentimento": "...", "resumo": "...", "proxima_acao": "..."}`;

      const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-4o-mini',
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
      const { error: updateError } = await supabaseClient
        .from('historico_cobranca_whatsapp')
        .update({
          ia_sentimento: insights.sentimento,
          ia_resumo: insights.resumo,
          ia_proxima_acao: insights.proxima_acao,
        })
        .eq('id', id);

      if (updateError) throw updateError;

      return new Response(JSON.stringify({ success: true, insights }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    } catch (error) {
      return problem(req, 'INTERNAL', error.message);
    }
  })
);
