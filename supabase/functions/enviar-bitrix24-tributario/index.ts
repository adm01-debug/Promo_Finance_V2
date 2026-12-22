// Edge Function: enviar-bitrix24-tributario
// Registra a análise tributária no audit_logs do Finance e avisa o time pelo Zapp.
// O Deal no Bitrix24 foi removido (substituição do Bitrix24).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { createLogger } from '../_shared/observability.ts';
import { validateContract } from '../_shared/contract-validator.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { corsHeadersPara } from '../_shared/cors.ts';

import { getRequestId } from '../_shared/correlation.ts';
import { withEdgeObservability, segundoPlano } from '../_shared/edge-observability.ts';
import { enviarRecadoZapp } from '../_shared/zapp-notify.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { problem } from '../_shared/http-errors.ts';
const _BxTribSchema = z.object({
  empresaId: z.string().uuid(),
  signedUrl: z.string().url(),
  empresaNome: z.string().min(1),
  periodo: z.string().min(1),
  regimeRecomendado: z.string().min(1),
  economiaAnual: z.number(),
});

interface ReqBody {
  empresaId: string;
  signedUrl: string;
  empresaNome: string;
  periodo: string;
  regimeRecomendado: string;
  economiaAnual: number;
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

      // O recado sai pelo Zapp Web V2; o histórico fica no registro local abaixo.

      const economiaTxt =
        body.economiaAnual > 0
          ? `Economia anual estimada: R$ ${body.economiaAnual.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`
          : 'Sem economia adicional vs. regime atual';

      // Recado ao time pelo Zapp Web V2 (porta única de mensagens).
      const recado = await enviarRecadoZapp({
        texto: `*Análise Tributária — ${body.periodo}*\n\nEmpresa: ${body.empresaNome}\nRegime recomendado: ${body.regimeRecomendado}\n${economiaTxt}\n\nPDF: ${body.signedUrl}`,
      });

      // Registro próprio (substitui o Deal no Bitrix24): a análise fica no
      // audit_logs do Finance, sem a URL assinada do PDF, e o recado sai pelo Zapp.
      let registroId: string | null = null;
      try {
        const admin = createClient(
          supabaseUrl,
          Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? anonKey
        );
        const { data: registro, error: regErr } = await admin
          .from('audit_logs')
          .insert({
            user_id: userId,
            action: 'OTHER',
            table_name: 'empresas',
            record_id: body.empresaId,
            new_data: {
              tipo: 'analise_tributaria',
              periodo: body.periodo,
              regime_recomendado: body.regimeRecomendado,
              economia_anual: body.economiaAnual,
            },
            details: `Análise Tributária — ${body.periodo} — ${body.regimeRecomendado}`,
          })
          .select('id')
          .single();
        if (regErr) throw regErr;
        registroId = registro?.id ? String(registro.id) : null;
      } catch (regErr) {
        // Histórico perdido não invalida o recado entregue.
        logger.warn('registro_analise_falhou', {
          error_message: mensagemErro(regErr),
          context: { empresaId: body.empresaId },
        });
      }

      const canal = recado === 'enviado' ? 'zapp' : registroId ? 'interno' : null;
      if (!canal) {
        logger.error('fn_failure', {
          duration_ms: Date.now() - t0,
          status_code: 503,
          error_message: 'recado e registro local indisponíveis',
        });
        await segundoPlano(logger.flush());
        return problem(
          req,
          'SECRET_MISSING',
          'Nenhum canal de entrega disponível: Zapp Web V2 desligado e registro local falhou'
        );
      }

      logger.info('fn_success', {
        duration_ms: Date.now() - t0,
        status_code: 200,
        context: { registroId, empresaId: body.empresaId, canal },
      });
      await segundoPlano(logger.flush());
<<<<<<< ours
<<<<<<< ours
=======
>>>>>>> theirs
      return new Response(JSON.stringify({ success: true, registroId, canal }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
<<<<<<< ours
=======
      return new Response(
        JSON.stringify({ success: true, registroId, canal }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
>>>>>>> theirs
=======
>>>>>>> theirs
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      logger.error('fn_failure', {
        duration_ms: Date.now() - t0,
        status_code: 500,
        error_message: msg,
      });
      await segundoPlano(logger.flush());
      // Detalhe do erro fica só no log — ao cliente vai mensagem genérica.
      return problem(req, 'INTERNAL', 'Erro ao registrar a análise tributária');
    }
  })
);
