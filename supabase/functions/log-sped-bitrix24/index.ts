// Edge Function: log-sped-bitrix24
// Registra no Finance (audit_logs) e avisa o time pelo Zapp Web V2 o resultado
// de cada geracao SPED ECF/ECD: BLOQUEADA, GERADA ou TRANSMITIDA.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { validatePayload, parseJsonBody } from '../_shared/validation.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { createLogger } from '../_shared/observability.ts';
import { corsHeadersPara } from '../_shared/cors.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability, segundoPlano } from '../_shared/edge-observability.ts';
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

      // O aviso ao time sai pelo Zapp Web V2 e o historico fica no audit_logs local.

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
        return problem(req, 'VALIDATION_ERROR', 'Campos obrigatorios ausentes');
      }

      const statusLabel =
        body.status === 'bloqueado'
          ? 'BLOQUEADO'
          : body.status === 'transmitido'
            ? 'TRANSMITIDO'
            : 'GERADO';

      // FIN-18: o aviso ao time e texto livre; CNPJ mascarado e sem URL assinada de arquivo.
      const linhasComentario: string[] = [
        `Geracao SPED ${semQuebraDeLinha(body.tipo)} ${body.anoCalendario}`,
        `Empresa: ${semQuebraDeLinha(body.empresaNome)} (${mascararCnpj(body.cnpj)})`,
        `Status: ${statusLabel}`,
        `Erros: ${body.totalErros} - Avisos: ${body.totalAvisos}`,
      ];
      if (typeof body.totalLinhas === 'number')
        linhasComentario.push(`Linhas: ${body.totalLinhas}`);
      if (typeof body.totalLancamentos === 'number')
        linhasComentario.push(`Lancamentos: ${body.totalLancamentos}`);
      if (body.hashSha256)
        linhasComentario.push(`Hash SHA-256: ${body.hashSha256.slice(0, 16)}...`);

      // 1. Resumo ao time pelo Zapp Web V2 (unica porta de mensagens).
      const textoZapp = linhasComentario.join('\n');
      const recado = await enviarRecadoZapp({ texto: textoZapp });

      // 2. Registro proprio (substitui o Deal no Bitrix24): historico em audit_logs.
      let registroId: string | null = null;
      try {
        const supabaseService = createClient(
          supabaseUrl,
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? anonKey
        );
        const { data: registro, error: regErr } = await supabaseService
          .from('audit_logs')
          .insert({
            action: 'OTHER',
            table_name: 'sped_contabil_arquivos',
            record_id: body.arquivoId ?? null,
            new_data: {
              tipo: body.tipo,
              ano: body.anoCalendario,
              status: body.status,
              erros: body.totalErros,
              avisos: body.totalAvisos,
            },
            details: `Log de geracao SPED ${body.tipo} ${body.anoCalendario} (${body.status})`,
          })
          .select('id')
          .single();
        if (regErr) throw regErr;
        registroId = registro?.id ? String(registro.id) : null;
      } catch (regErr) {
        logger.warn('registro_sped_falhou', {
          error_message: mensagemErro(regErr),
          context: { empresaId: body.empresaId, tipo: body.tipo },
        });
      }

      // A entrega e secundaria: o objetivo desta edge e registrar a geracao
      // no audit_logs local. Aviso desligado nao vira erro.
      const canal = recado === 'enviado' ? 'zapp' : 'registro_local';

      logger.info('fn_success', {
        duration_ms: Date.now() - t0,
        status_code: 200,
        context: {
          registroId,
          empresaId: body.empresaId,
          tipo: body.tipo,
          status: body.status,
          canal,
        },
      });
      await segundoPlano(logger.flush());

      return new Response(JSON.stringify({ success: true, registroId, canal }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('fn_failure', {
        duration_ms: Date.now() - t0,
        status_code: 500,
        error_message: msg,
      });
      await segundoPlano(logger.flush());
      // Detalhe do erro fica so no log - ao cliente vai mensagem generica.
      return problem(req, 'INTERNAL', 'Erro ao registrar o log do SPED');
    }
  })
);
