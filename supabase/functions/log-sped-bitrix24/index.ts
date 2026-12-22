// Edge Function: log-sped-bitrix24
// Registra no Bitrix24 (timeline + status do deal) o resultado de cada geração SPED ECF/ECD,
// informando se foi BLOQUEADA ou GERADA e a quantidade de erros/avisos retornados.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { validatePayload, parseJsonBody } from '../_shared/validation.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { createLogger } from '../_shared/observability.ts';
import { corsHeadersPara } from '../_shared/cors.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability, segundoPlano } from '../_shared/edge-observability.ts';
import { integracaoDesativada } from '../_shared/resilience.ts';
import { enviarRecadoZapp } from '../_shared/zapp-notify.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { problem } from '../_shared/http-errors.ts';
import { mascararCnpj, semQuebraDeLinha } from '../_shared/bitrix-ip.ts';
interface ReqBody {
  empresaId: string;
  empresaNome: string;
  cnpj: string;
  tipo: 'ECF' | 'ECD';
  anoCalendario: number;
  status: 'gerado' | 'bloqueado' | 'transmitido';
  totalErros: number;
  totalAvisos: number;
  totalLinhas?: number;
  totalLancamentos?: number;
  hashSha256?: string | null;
  signedUrl?: string | null;
  arquivoId?: string | null;
  dealId?: string | null;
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

  if ((res.status === 429 || res.status >= 500) && attempt < 3) {
    await sleep(2 ** attempt * 500);
    return bitrixCall(method, params, attempt + 1);
  }

  const data = await res.json();
  if (data.error) throw new Error(`Bitrix erro: ${data.error_description ?? data.error}`);
  return data;
}

Deno.serve(
  withEdgeObservability('log-sped-bitrix24', async (req) => {
    const corsHeaders = corsHeadersPara(req);

    if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

    const logger = createLogger('log-sped-bitrix24', getRequestId(req));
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
      if (claimsErr || !claimsData?.claims) {
        return problem(req, 'UNAUTHORIZED', 'Unauthorized');
      }

      // O kill-switch do Bitrix24 não fecha mais a função: desde 14/12/2026 o
      // resumo da geração SPED sai pelo Zapp Web V2 e o deal passou a ser
      // registro opcional. O switch agora só decide se o deal é tentado.

      const __json = await parseJsonBody(req, 'log-sped-bitrix24');
      if (!__json.success) return __json.response;
      const body = __json.data as ReqBody;
      const __contract = validatePayload(
        z
          .object({
            empresaId: z.string().trim().min(1),
            empresaNome: z.string().trim().min(1),
            tipo: z.enum(['ECF', 'ECD']),
            anoCalendario: z.union([z.string().trim().min(1), z.number()]),
            status: z.enum(['gerado', 'bloqueado', 'transmitido']),
          })
          .passthrough(),
        (typeof body === 'object' ? body : {}) as unknown,
        'log-sped-bitrix24',
        req
      );
      if (!__contract.success) return __contract.response;

      if (
        !body.empresaId ||
        !body.empresaNome ||
        !body.tipo ||
        !body.anoCalendario ||
        !body.status
      ) {
        return problem(req, 'VALIDATION_ERROR', 'Campos obrigatórios ausentes');
      }

      const statusLabel =
        body.status === 'bloqueado'
          ? '🔴 BLOQUEADO'
          : body.status === 'transmitido'
            ? '✅ TRANSMITIDO'
            : '🟢 GERADO';

      const titulo = `SPED ${body.tipo} ${body.anoCalendario} — ${body.empresaNome} — ${statusLabel}`;

      // FIN-18: o comentario vai para o CRM, fora do controle do sistema.
      // CNPJ mascarado e sem URL assinada de arquivo.
      const linhasComentario: string[] = [
        `Geracao SPED ${semQuebraDeLinha(body.tipo)} ${body.anoCalendario}`,
        `Empresa: ${semQuebraDeLinha(body.empresaNome)} (${mascararCnpj(body.cnpj)})`,
        `Status: ${statusLabel}`,
        `Erros: ${body.totalErros} · Avisos: ${body.totalAvisos}`,
      ];
      if (typeof body.totalLinhas === 'number')
        linhasComentario.push(`Linhas: ${body.totalLinhas}`);
      if (typeof body.totalLancamentos === 'number')
        linhasComentario.push(`Lançamentos: ${body.totalLancamentos}`);
      if (body.hashSha256) linhasComentario.push(`Hash SHA-256: ${body.hashSha256.slice(0, 16)}…`);

      const comentario = linhasComentario.join('\n');

      // 1. Resumo ao time pelo Zapp Web V2 (decisão do dono, 14/12/2026).
      // O Bitrix24 nunca foi conectado em produção, então a timeline nunca
      // recebeu nada: o aviso de geração bloqueada não chegava a ninguém.
      // Mesmo texto, no formato de negrito do WhatsApp.
      const textoZapp = linhasComentario
        .map((l) => l.replace('[B]', '*').replace('[/B]', '*'))
        .join('\n');
      const recado = await enviarRecadoZapp({ texto: textoZapp });

      // 2. Deal no Bitrix24 é registro opcional; falha dele não invalida o aviso.
      let dealId = body.dealId ?? undefined;
      let dealUrl: string | null = null;
      if (!integracaoDesativada('bitrix24')) {
        try {
          if (!dealId) {
            const dealRes = (await bitrixCall('crm.deal.add', {
              fields: {
                TITLE: titulo,
                COMMENTS: comentario,
                CURRENCY_ID: 'BRL',
                STAGE_ID: body.status === 'bloqueado' ? 'NEW' : 'PREPARATION',
                UF_CRM_SPED_TIPO: body.tipo,
                UF_CRM_SPED_STATUS: body.status,
              },
            })) as { result?: number };
            dealId = String(dealRes.result ?? '');
          } else {
            // Atualiza status do deal existente
            await bitrixCall('crm.deal.update', {
              id: dealId,
              fields: {
                TITLE: titulo,
                STAGE_ID:
                  body.status === 'bloqueado'
                    ? 'NEW'
                    : body.status === 'transmitido'
                      ? 'WON'
                      : 'PREPARATION',
              },
            });
          }
          dealUrl = `https://${Deno.env.get('BITRIX24_DOMAIN')}/crm/deal/details/${dealId}/`;
        } catch (dealErr) {
          logger.warn('bitrix_deal_falhou', {
            error_message: mensagemErro(dealErr),
            context: { empresaId: body.empresaId, tipo: body.tipo },
          });
        }
      }

      // Persiste log local em audit_logs (best-effort)
      const supabaseService = createClient(
        supabaseUrl,
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? anonKey
      );
      try {
        await supabaseService.from('audit_logs').insert({
          action: 'OTHER',
          table_name: 'sped_contabil_arquivos',
          record_id: body.arquivoId ?? null,
          new_data: {
            tipo: body.tipo,
            ano: body.anoCalendario,
            status: body.status,
            erros: body.totalErros,
            avisos: body.totalAvisos,
            deal_id: dealId,
          },
          details: `Bitrix24: log de geração SPED ${body.tipo} ${body.anoCalendario} (${body.status})`,
        });
      } catch {
        // log local é best-effort
      }

      // Aqui a entrega é secundária: o objetivo desta edge é registrar a geração
      // no audit_logs local, que já aconteceu. Aviso desligado não vira erro.
      const canal = recado === 'enviado' ? 'zapp' : dealUrl ? 'bitrix24' : 'registro_local';

      logger.info('fn_success', {
        duration_ms: Date.now() - t0,
        status_code: 200,
        context: { dealId, empresaId: body.empresaId, tipo: body.tipo, status: body.status, canal },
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
