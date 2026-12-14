import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  validatePayload,
  createErrorResponse,
  AnalyzeDocumentSchema,
  corsHeaders,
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
const log = createLogger('analyze-document');

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = corsHeadersPara(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const guard = await exigirUsuario(req);
  if (!guard.ok) return guard.resposta;

  try {
    // Rate limit: 20 req/min por IP (endpoint de IA com custo)
    const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (supabaseUrl && serviceRoleKey) {
      const supa = createClient(supabaseUrl, serviceRoleKey);
      const rl = await checkRateLimit(supa, {
        endpoint: 'analyze-document',
        ip,
        limit: 20,
        windowSeconds: 60,
        userAgent: req.headers.get('user-agent'),
      });
      if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);
    }

    const __json = await parseJsonBody(req, 'analyze-document');
    if (!__json.success) return __json.response;
    const body = __json.data;
    const validation = validatePayload(AnalyzeDocumentSchema, body);

    if (!validation.success) {
      return validation.response;
    }

    const { fileName, fileType, fileContent } = validation.data;

    const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
    // Segredo ausente é falha do servidor (503 nomeando o segredo), não 500
    // genérico: o operador precisa saber o que falta no ambiente.
    if (!OPENROUTER_API_KEY) return erros.segredoAusente(req, 'OPENROUTER_API_KEY');

    // fileName vem do cliente e pode conter PII em texto livre — fora do
    // evento persistido; o tipo MIME já diz o que precisamos saber.
    log.info(`Analyzing document (${fileType})`);

    // Determine analysis prompt based on file type
    let analysisPrompt = `Analise o seguinte documento financeiro e extraia as informações relevantes:

Nome do arquivo: ${fileName}
Tipo: ${fileType}

`;

    // For images and PDFs, use vision capabilities
    const isImage = fileType.startsWith('image/');
    const isPDF = fileType === 'application/pdf';

    let messages: any[] = [];

    if (isImage) {
      messages = [
        {
          role: 'system',
          content: `Você é um analista financeiro especializado em extrair informações de documentos.
          
Ao analisar documentos financeiros, extraia:
1. **Tipo de documento** (boleto, nota fiscal, extrato, contrato, etc.)
2. **Valores** identificados
3. **Datas importantes** (vencimento, emissão, pagamento)
4. **Partes envolvidas** (pagador, beneficiário, cliente, fornecedor)
5. **Códigos e referências** (número do documento, código de barras, etc.)
6. **Observações relevantes** para o departamento financeiro

Formate a resposta de forma clara e estruturada em português brasileiro.`,
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Analise esta imagem de documento financeiro: ${fileName}`,
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:${fileType};base64,${fileContent}`,
              },
            },
          ],
        },
      ];
    } else {
      // For text-based files (CSV, TXT, etc.), decode and analyze
      let textContent = '';
      try {
        const bytes = Uint8Array.from(atob(fileContent), (c) => c.charCodeAt(0));
        textContent = new TextDecoder().decode(bytes);
        // Limit content size
        if (textContent.length > 10000) {
          textContent = textContent.substring(0, 10000) + '\n\n[... conteúdo truncado ...]';
        }
      } catch (e: unknown) {
        log.error('Erro ao decodificar arquivo:', {
          error_message: mensagemErro(e),
          context: contextoErro(e),
        });
        textContent = '[Não foi possível decodificar o conteúdo do arquivo]';
      }

      messages = [
        {
          role: 'system',
          content: `Você é um analista financeiro especializado em extrair informações de documentos.
          
Ao analisar documentos financeiros, extraia:
1. **Tipo de documento** e seu propósito
2. **Valores e totais** identificados
3. **Datas importantes**
4. **Padrões e tendências** (para extratos e planilhas)
5. **Anomalias ou pontos de atenção**
6. **Resumo executivo** com insights acionáveis

Formate a resposta de forma clara e estruturada em português brasileiro.`,
        },
        {
          role: 'user',
          content: `${analysisPrompt}

Conteúdo do documento:
\`\`\`
${textContent}
\`\`\``,
        },
      ];
    }

    const { response: aiResp, text: aiText } = await fetchComTimeout(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: isImage ? 'google/gemini-3-flash-preview' : 'google/gemini-3-flash-preview',
          messages,
        }),
      }
    );

    if (!aiResp.ok) {
      const errorText = aiText;
      log.error('AI gateway error:', { context: { args: [aiResp.status, errorText] } });
      throw new Error('Erro ao analisar documento');
    }

    const data = JSON.parse(aiText);
    const analysis =
      data.choices?.[0]?.message?.content || 'Não foi possível analisar o documento.';

    log.info('Document analysis complete');

    return new Response(
      JSON.stringify({
        success: true,
        analysis,
        fileName,
        fileType,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    log.error('Document analysis error:', {
      error_message: mensagemErro(error),
      context: contextoErro(error),
    });
    return problem(
      req,
      'INTERNAL',
      error instanceof Error ? error.message : 'Erro desconhecido',
      undefined,
      { success: false }
    );
  }
};

if (import.meta.main) {
  serve(
    withEdgeObservability('analyze-document', async (req) => {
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
