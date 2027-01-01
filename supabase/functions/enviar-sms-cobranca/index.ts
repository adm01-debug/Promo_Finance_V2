import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { exigirInternaOuUsuario, exigirVinculoEmpresa } from '../_shared/auth-guard.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { createLogger } from '../_shared/observability.ts';
import { contextoErro, mensagemErro } from '../_shared/erros.ts';
import { problem } from '../_shared/http-errors.ts';
import { fetchComTimeout } from '../_shared/resilience.ts';
import { validatePayload } from '../_shared/validation.ts';
import { montarMensagem, normalizarTelefoneE164 } from './mensagem.ts';
import { RequestSchema } from './schema.ts';

const log = createLogger('enviar-sms-cobranca');

/**
 * Canal SMS da cobrança (etapa 202 / ACH-UI-05): até esta PR o botão "SMS"
 * do diálogo de cobrança era um placeholder `disabled` e as colunas
 * `alert_configurations.notify_sms` / `sms_numbers` não tinham nenhum
 * consumidor. O provedor é escolhido por variável de ambiente, então trocar de
 * fornecedor não exige deploy de código:
 *
 *   SMS_PROVIDER=twilio   TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM
 *   SMS_PROVIDER=zenvia   ZENVIA_TOKEN + ZENVIA_FROM
 *
 * Sem provedor configurado a função responde 503 `sms_sem_provedor` — nunca
 * finge sucesso. Esse é o mesmo defeito que a etapa 103 corrigiu no WhatsApp
 * ("link gerado" não é envio): o chamador precisa distinguir enviado de
 * não-enviado para não marcar a cobrança como entregue.
 */
const SMS_TIMEOUT_MS = 10000;

type Provedor =
  | { tipo: 'twilio'; sid: string; token: string; from: string }
  | { tipo: 'zenvia'; token: string; from: string }
  | null;

function provedorConfigurado(): Provedor {
  if (Deno.env.get('SMS_PROVIDER') === 'twilio') {
    const sid = Deno.env.get('TWILIO_ACCOUNT_SID');
    const token = Deno.env.get('TWILIO_AUTH_TOKEN');
    const from = Deno.env.get('TWILIO_FROM');
    if (sid && token && from) return { tipo: 'twilio', sid, token, from };
  }
  if (Deno.env.get('SMS_PROVIDER') === 'zenvia') {
    const token = Deno.env.get('ZENVIA_TOKEN');
    const from = Deno.env.get('ZENVIA_FROM');
    if (token && from) return { tipo: 'zenvia', token, from };
  }
  return null;
}

async function enviarPeloProvedor(
  provedor: NonNullable<Provedor>,
  para: string,
  texto: string
): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  try {
    if (provedor.tipo === 'twilio') {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${provedor.sid}/Messages.json`;
      const corpo = new URLSearchParams({
        To: para,
        From: provedor.from,
        Body: texto,
      });
      const { response, text } = await fetchComTimeout(
        url,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${btoa(`${provedor.sid}:${provedor.token}`)}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: corpo.toString(),
        },
        SMS_TIMEOUT_MS
      );
      if (!response.ok) {
        return {
          ok: false,
          erro: `twilio ${response.status}: ${text.slice(0, 200)}`,
        };
      }
      const json = JSON.parse(text) as { sid?: string };
      return { ok: true, id: json.sid ?? '' };
    }

    const { response, text } = await fetchComTimeout(
      `https://api.zenvia.com/v2/channels/sms/messages`,
      {
        method: 'POST',
        headers: {
          'X-API-TOKEN': provedor.token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: provedor.from,
          to: para,
          contents: [{ type: 'text', text: texto }],
        }),
      },
      SMS_TIMEOUT_MS
    );
    if (!response.ok) {
      return {
        ok: false,
        erro: `zenvia ${response.status}: ${text.slice(0, 200)}`,
      };
    }
    const json = JSON.parse(text) as { id?: string };
    return { ok: true, id: json.id ?? '' };
  } catch (e) {
    return { ok: false, erro: mensagemErro(e) };
  }
}

export const handler = async (req: Request): Promise<Response> => {
  const cors = corsHeadersPara(req);
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

  const auth = await exigirInternaOuUsuario(req, 'enviar_sms_cobranca');
  if (!auth.ok) return auth.resposta;

  const provedor = provedorConfigurado();
  if (!provedor) {
    return problem(
      req,
      'INTERNAL',
      'Nenhum provedor de SMS configurado (SMS_PROVIDER/TWILIO_*/ZENVIA_*). ' +
        'Nenhuma mensagem foi enviada.',
      undefined,
      { motivo: 'sms_sem_provedor' },
      503
    );
  }

  try {
    const json = await req.json().catch(() => null);
    const payload = validatePayload(RequestSchema, json, 'enviar-sms-cobranca', req);
    if (!payload.success) return payload.response;

    // Chamador usuario (botao de cobranca) so opera na empresa a que pertence;
    // a automacao interna (cron) ja e confiavel por construcao.
    if (auth.dados.origem === 'usuario' && auth.dados.userId) {
      const vinculo = await exigirVinculoEmpresa(auth.dados.userId, payload.data.empresa_id, req);
      if (!vinculo.ok) return vinculo.resposta;
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const resultados: Array<{
      conta_receber_id: string;
      status: 'enviado' | 'falhou' | 'sem_telefone';
      provider_message_id?: string;
      erro?: string;
    }> = [];

    for (const item of payload.data.contas) {
      const { data: conta, error } = await supabase
        .from('contas_receber')
        .select('id, cliente_id, cliente_nome, descricao, valor, data_vencimento, empresa_id')
        .eq('id', item.conta_receber_id)
        .eq('empresa_id', payload.data.empresa_id)
        .maybeSingle();

      if (error || !conta) {
        resultados.push({
          conta_receber_id: item.conta_receber_id,
          status: 'falhou',
          erro: error?.message ?? 'título não encontrado nesta empresa',
        });
        continue;
      }

      const { data: cliente } = conta.cliente_id
        ? await supabase
            .from('clientes')
            .select('telefone')
            .eq('id', conta.cliente_id)
            .maybeSingle()
        : { data: null };

      const para = normalizarTelefoneE164(cliente?.telefone ?? '');
      if (!para) {
        resultados.push({
          conta_receber_id: item.conta_receber_id,
          status: 'sem_telefone',
          erro: 'Cliente sem telefone em formato válido para SMS.',
        });
        continue;
      }

      const texto = item.mensagem ?? montarMensagem(conta);
      const envio = await enviarPeloProvedor(provedor, para, texto);

      // Auditoria no mesmo lugar em que o WhatsApp e o e-mail registram: a
      // régua (processar-fila-cobrancas) lê `execucoes_cobranca.canal`.
      // Chamada interna é a régua, que registra a execução ela mesma. Pelo botão,
      // a linha é do usuário: `user_id` é obrigatório e aqui não há sessão.
      if (auth.dados.origem === 'usuario') {
        const { error: erroRegistro } = await supabase.from('execucoes_cobranca').insert({
          user_id: auth.dados.userId,
          empresa_id: payload.data.empresa_id,
          cliente_id: conta.cliente_id,
          conta_receber_id: conta.id,
          cliente_nome: conta.cliente_nome,
          destinatario: para,
          canal: 'sms',
          status: envio.ok ? 'enviado' : 'falhou',
          mensagem: texto,
          provider: provedor.tipo,
          erro_mensagem: envio.ok ? null : envio.erro,
          metadata: { provider_message_id: envio.ok ? envio.id : null },
        });
        if (erroRegistro) console.error('[enviar-sms-cobranca] registro:', erroRegistro.message);
      }

      resultados.push(
        envio.ok
          ? {
              conta_receber_id: item.conta_receber_id,
              status: 'enviado',
              provider_message_id: envio.id,
            }
          : {
              conta_receber_id: item.conta_receber_id,
              status: 'falhou',
              erro: envio.erro,
            }
      );
      if (!envio.ok) {
        log.warn('Falha no envio de SMS', {
          error_message: envio.erro,
          context: { conta_id: conta.id, provedor: provedor.tipo },
        });
      }
    }

    const enviados = resultados.filter((r) => r.status === 'enviado').length;
    return new Response(
      JSON.stringify({
        provedor: provedor.tipo,
        enviados,
        total: resultados.length,
        resultados,
      }),
      { status: 200, headers: { ...cors, 'Content-Type': 'application/json' } }
    );
  } catch (e) {
    log.error('Erro inesperado no envio de SMS', contextoErro(e));
    return problem(req, 'INTERNAL', mensagemErro(e), undefined, undefined, 500);
  }
};

if (import.meta.main) serve(handler);
