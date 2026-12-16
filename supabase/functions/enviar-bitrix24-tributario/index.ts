// Edge Function: enviar-bitrix24-tributario
// Cria Deal no Bitrix24 + anexa PDF tributário + comentário com resumo
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { createLogger } from '../_shared/observability.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { corsHeadersPara } from '../_shared/cors.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability, segundoPlano } from '../_shared/edge-observability.ts';
import { integracaoDesativada } from '../_shared/resilience.ts';
import { enviarRecadoZapp } from '../_shared/zapp-notify.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { problem } from '../_shared/http-errors.ts';
import { semQuebraDeLinha } from '../_shared/bitrix-ip.ts';
const _BxTribSchema = z.object({
  empresaId: z.string().uuid(),
  signedUrl: z.string().url(),
  empresaNome: z.string().min(1),
  periodo: z.string().min(1),
  regimeRecomendado: z.string().min(1),
  economiaAnual: z.number(),
  dealId: z.string().optional(),
});

interface ReqBody {
  empresaId: string;
  signedUrl: string;
  empresaNome: string;
  periodo: string;
  regimeRecomendado: string;
  economiaAnual: number;
  dealId?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function bitrixCall(
  method: string,
  params: Record<string, unknown>,
  attempt = 0
): Promise<Record<string, unknown>> {
  const domain = Deno.env.get('BITRIX24_DOMAIN');
  const token = Deno.env.get('BITRIX24_ACCESS_TOKEN');
  if (!domain || !token) throw new Error('Bitrix24 não configurado');

  const url = `https://${domain}/rest/${method}.json?auth=${token}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    // Etapa 180: sem timeout o Bitrix pendurado segurava a edge ate o limite.
    signal: AbortSignal.timeout(15_000),
  });

  if (res.status === 429 || res.status >= 500) {
    if (attempt < 3) {
      await sleep(2 ** attempt * 500);
      return bitrixCall(method, params, attempt + 1);
    }
  }

  const data = await res.json();
  if (data.error) {
    throw new Error(`Bitrix erro: ${data.error_description ?? data.error}`);
  }
  return data;
}

Deno.serve(
  withEdgeObservability('enviar-bitrix24-tributario', async (req) => {
    const corsHeaders = corsHeadersPara(req);
    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const logger = createLogger('enviar-bitrix24-tributario', getRequestId(req));
    const t0 = Date.now();
    logger.info('fn_start');

    try {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader?.startsWith('Bearer ')) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }

      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
      const supabaseAuth = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const token = authHeader.replace('Bearer ', '');
      const { data: claimsData, error: claimsErr } = await supabaseAuth.auth.getClaims(token);
      // Exigir `sub`: a anon key (pública) também é um JWT válido do projeto,
      // mas não carrega subject — sem esta checagem ela passaria o guard.
      if (claimsErr || !claimsData?.claims?.sub) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }

      const _raw = await req.json();
      const _v = await validateContract(_BxTribSchema, _raw, req);
      if (!_v.success) return _v.response;
      const body = _v.data as unknown as ReqBody;
      if (!body.empresaId || !body.signedUrl || !body.empresaNome) {
        return problem(req, 'VALIDATION_ERROR', 'Campos obrigatórios ausentes');
      }

      const userId = claimsData.claims.sub;
      const { data: acesso, error: acessoErr } = await supabaseAuth
        .from('user_empresas')
        .select('empresa_id')
        .eq('user_id', userId)
        .eq('empresa_id', body.empresaId)
        .eq('ativo', true)
        .maybeSingle();
      if (acessoErr || !acesso) {
        return problem(req, 'FORBIDDEN', 'Acesso negado a esta empresa');
      }

      // O kill-switch do Bitrix24 não fecha mais a função: desde 14/12/2026 a
      // mensagem ao time sai pelo Zapp Web V2 e o deal é só registro. Ele agora
      // decide apenas se o deal é tentado, mais abaixo.

      const titulo = `Recomendação Tributária — ${semQuebraDeLinha(body.empresaNome)} — ${semQuebraDeLinha(body.periodo)}`;
      const economiaTxt =
        body.economiaAnual > 0
          ? `Economia anual estimada: R$ ${body.economiaAnual.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
          : 'Sem economia adicional vs. regime atual';
      // FIN-18: o deal fica no CRM; a URL assinada do PDF nao vai junto.
      const comentario = `Analise Tributaria — ${semQuebraDeLinha(body.periodo)}\n\nRegime recomendado: ${semQuebraDeLinha(body.regimeRecomendado)}\n${economiaTxt}`;

      let dealId = body.dealId;
      let dealUrl: string | null = null;

      // 1. Recado ao time pelo Zapp Web V2 (decisão do dono, 14/12/2026).
      // Antes a análise ia como comentário na timeline de um deal Bitrix24 que
      // nunca foi conectado em produção — a mensagem não chegava a ninguém.
      const recado = await enviarRecadoZapp({
        texto: `*Análise Tributária — ${body.periodo}*\n\nEmpresa: ${body.empresaNome}\nRegime recomendado: ${body.regimeRecomendado}\n${economiaTxt}\n\nPDF: ${body.signedUrl}`,
      });

      // 2. Deal no Bitrix24 é registro opcional: ele não pode ser pré-requisito
      // para o recado ter saído, nem derrubar a resposta quando falha.
      if (!integracaoDesativada('bitrix24')) {
        try {
          if (!dealId) {
            // Cria novo Deal
            const dealRes = (await bitrixCall('crm.deal.add', {
              fields: {
                TITLE: titulo,
                COMMENTS: comentario,
                OPPORTUNITY: body.economiaAnual,
                CURRENCY_ID: 'BRL',
                STAGE_ID: 'NEW',
              },
            })) as { result?: number };
            dealId = String(dealRes.result ?? '');
          } else {
            // Atualiza Deal existente
            await bitrixCall('crm.deal.update', {
              id: dealId,
              fields: {
                TITLE: titulo,
                COMMENTS: comentario,
              },
            });
          }
          dealUrl = `https://${Deno.env.get('BITRIX24_DOMAIN')}/crm/deal/details/${dealId}/`;
        } catch (dealErr) {
          // Histórico do CRM perdido não invalida o recado entregue.
          logger.warn('bitrix_deal_falhou', {
            error_message: mensagemErro(dealErr),
            context: { empresaId: body.empresaId },
          });
        }
      }

      const canal = recado === 'enviado' ? 'zapp' : dealUrl ? 'bitrix24' : null;
      if (!canal) {
        logger.error('fn_failure', {
          duration_ms: Date.now() - t0,
          status_code: 503,
          error_message: 'recado e deal indisponíveis',
        });
        await segundoPlano(logger.flush());
        return problem(
          req,
          'SECRET_MISSING',
          'Nenhum canal de entrega disponível: Zapp Web V2 e Bitrix24 estão desligados'
        );
      }

      logger.info('fn_success', {
        duration_ms: Date.now() - t0,
        status_code: 200,
        context: { dealId, empresaId: body.empresaId, canal },
      });
      await segundoPlano(logger.flush());
      return new Response(
        JSON.stringify({ success: true, dealId: dealId ?? null, dealUrl, canal }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('fn_failure', {
        duration_ms: Date.now() - t0,
        status_code: 500,
        error_message: msg,
      });
      await segundoPlano(logger.flush());
      // Detalhe do erro (inclui error_description do Bitrix24) fica só no
      // log — ao cliente vai mensagem genérica, sem internals de terceiros.
      return problem(req, 'INTERNAL', 'Erro ao comunicar com o Bitrix24');
    }
  })
);
