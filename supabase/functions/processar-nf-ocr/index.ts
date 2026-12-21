import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { validatePayload } from '../_shared/validation.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro, contextoErro } from '../_shared/erros.ts';
import { withEdgeObservability } from '../_shared/edge-observability.ts';
import { erros, problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';
import {
  montarAtualizacaoErro,
  montarAtualizacaoSucesso,
  montarRegistroInicial,
} from './payload.ts';
import { IA_CHAT_URL, IA_PADRAO, lerTextoDoPdf } from '../_shared/ia.ts';
const log = createLogger('processar-nf-ocr');

const TOOL_DEF = {
  type: 'function',
  function: {
    name: 'extract_nf_data',
    description: 'Extrai dados estruturados de uma nota fiscal brasileira (NFe/NFSe).',
    parameters: {
      type: 'object',
      properties: {
        cnpj_emissor: { type: 'string', description: 'CNPJ do emissor (apenas dígitos)' },
        razao_social_emissor: { type: 'string' },
        cnpj_tomador: {
          type: 'string',
          description: 'CNPJ do tomador/destinatário (apenas dígitos)',
        },
        razao_social_tomador: { type: 'string' },
        numero_nf: { type: 'string' },
        data_emissao: { type: 'string', description: 'ISO YYYY-MM-DD' },
        valor_total: { type: 'number' },
        descricao: { type: 'string' },
        cfop: { type: 'string' },
        impostos: {
          type: 'object',
          properties: {
            icms: { type: 'number' },
            ipi: { type: 'number' },
            pis: { type: 'number' },
            cofins: { type: 'number' },
            iss: { type: 'number' },
            cbs: { type: 'number' },
            ibs: { type: 'number' },
          },
        },
      },
      required: ['valor_total', 'data_emissao'],
      additionalProperties: false,
    },
  },
};

serve(
  withEdgeObservability('processar-nf-ocr', async (req) => {
    const _t0 = Date.now();
    try {
      const corsHeaders = corsHeadersPara(req);
      if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

      const DEEPSEEK_API_KEY = Deno.env.get('DEEPSEEK_API_KEY');
      // Segredo ausente é falha do servidor (503 nomeando o segredo), antes de
      // baixar o arquivo ou gastar chamada de IA.
      if (!DEEPSEEK_API_KEY) return erros.segredoAusente(req, 'DEEPSEEK_API_KEY');

      try {
        const supabase = createClient(
          Deno.env.get('SUPABASE_URL')!,
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
          { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } }
        );

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          return problem(req, 'UNAUTHORIZED', 'Unauthorized');
        }

        // STEP 36: OCR de nota é chamada de visão (cara) — limite apertado.
        const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
        const { checkRateLimit, rateLimitResponse } = await import('../_shared/rate-limit.ts');
        const rl = await checkRateLimit(supabase, {
          endpoint: 'processar-nf-ocr',
          ip,
          limit: 10,
          windowSeconds: 60,
          userAgent: req.headers.get('user-agent'),
        });
        if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

        const rawJson = await req.json().catch(() => ({}));
        const OcrSchema = z
          .object({
            arquivo_url: z.string().optional(),
            arquivo_base64: z.string().optional(),
            arquivo_tipo: z.string().optional(),
            arquivo_nome: z.string().optional(),
            empresa_id: z.string().uuid(),
          })
          .refine((d) => !!(d.arquivo_base64 || d.arquivo_url), {
            message: 'arquivo_base64 ou arquivo_url é obrigatório',
          });
        const __c = validatePayload(OcrSchema, rawJson, 'processar-nf-ocr');
        if (!__c.success) return problem(req, 'VALIDATION_ERROR', 'Payload inválido', __c.details);
        const { arquivo_url, arquivo_base64, arquivo_tipo, arquivo_nome, empresa_id } = __c.data;

        // Cria registro inicial em status processando
        const { data: registro, error: errReg } = await supabase
          .from('notas_fiscais_ocr')
          .insert(montarRegistroInicial({ empresa_id, arquivo_url, arquivo_nome }))
          .select('id')
          .single();
        if (errReg) throw errReg;

        const imageUrl = arquivo_base64
          ? `data:${arquivo_tipo ?? 'image/jpeg'};base64,${arquivo_base64}`
          : arquivo_url;

        const conteudoNota =
          arquivo_base64 && arquivo_tipo === 'application/pdf'
            ? { type: 'text', text: await lerTextoDoPdf(DEEPSEEK_API_KEY, arquivo_base64) }
            : { type: 'image_url', image_url: { url: imageUrl } };

        // O timeout evita que um upstream travado segure o worker da edge até
        // o limite da plataforma — o registro fica preso em 'processando'.
        const { response: aiResp, text: aiRespText } = await fetchComTimeout(
          IA_CHAT_URL,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              ...IA_PADRAO,
              messages: [
                {
                  role: 'system',
                  content:
                    'Você é um especialista em OCR de notas fiscais brasileiras. Extraia os dados solicitados via tool calling. Use apenas dígitos para CNPJs. Datas em ISO YYYY-MM-DD.',
                },
                {
                  role: 'user',
                  content: [
                    { type: 'text', text: 'Extraia os dados desta nota fiscal.' },
                    conteudoNota,
                  ],
                },
              ],
              tools: [TOOL_DEF],
              tool_choice: { type: 'function', function: { name: 'extract_nf_data' } },
            }),
          }
        );

        if (!aiResp.ok) {
          const errTxt = aiRespText;
          const status = aiResp.status === 429 ? 429 : aiResp.status === 402 ? 402 : 500;
          const msg =
            aiResp.status === 429
              ? 'Rate limit excedido'
              : aiResp.status === 402
                ? 'Créditos esgotados'
                : 'Erro AI';
          await supabase
            .from('notas_fiscais_ocr')
            .update(montarAtualizacaoErro(`${msg}: ${errTxt}`))
            .eq('id', registro.id);
          return problem(
            req,
            status === 429 ? 'RATE_LIMITED' : status === 402 ? 'UPSTREAM_ERROR' : 'INTERNAL',
            msg,
            undefined,
            undefined,
            status
          );
        }

        const aiData = JSON.parse(aiRespText);
        const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
        if (!toolCall) throw new Error('IA não retornou tool call');

        const dadosExtraidos = JSON.parse(toolCall.function.arguments);

        await supabase
          .from('notas_fiscais_ocr')
          .update(montarAtualizacaoSucesso(dadosExtraidos))
          .eq('id', registro.id);

        return new Response(
          JSON.stringify({
            success: true,
            id: registro.id,
            dados_extraidos: dadosExtraidos,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } catch (e) {
        log.error('ocr error:', { error_message: mensagemErro(e), context: contextoErro(e) });
        return problem(req, 'INTERNAL', e instanceof Error ? e.message : 'erro');
      }
    } finally {
      log.info('request', { duration_ms: Date.now() - _t0 });
      await log.flush();
    }
  })
);
