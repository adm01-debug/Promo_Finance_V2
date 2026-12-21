// Edge Function: sincronizar-anomalia-bitrix24
// RB-022: a revisão da anomalia abre/atualiza uma Tarefa no módulo de tarefas do
// próprio sistema (promo-tarefas). O Bitrix24 não participa mais deste fluxo; o
// nome da função fica igual para o app e o deploy não precisarem mudar junto.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { validateContract } from '../_shared/contract-validator.ts';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { corsHeadersPara } from '../_shared/cors.ts';
import { withEdgeObservability, segundoPlano } from '../_shared/edge-observability.ts';
import { createLogger } from '../_shared/observability.ts';
import { mensagemErro } from '../_shared/erros.ts';
import { problem } from '../_shared/http-errors.ts';

const log = createLogger('sincronizar-anomalia-bitrix24');

const _SyncAnomSchema = z
  .object({
    anomaliaId: z.string().uuid(),
    evento: z.enum(['confirmada', 'falso_positivo', 'parecer', 'reaberta']),
  })
  .passthrough();

type Evento = 'confirmada' | 'falso_positivo' | 'parecer' | 'reaberta';

interface ReqBody {
  anomaliaId: string;
  evento: Evento;
}

const TIPO_LABEL: Record<string, string> = {
  movimentacao_outlier: 'Movimenta\u00e7\u00e3o at\u00edpica',
  pagamento_duplicado: 'Pagamento duplicado',
  conta_pagar_alta: 'Conta a pagar alta',
  conciliacao_atrasada: 'Concilia\u00e7\u00e3o atrasada',
  mudanca_regime_brusca: 'Varia\u00e7\u00e3o brusca de regime',
};

const TIME_ID = 'finance';
const REF_TIPO = 'anomalia_detectada';

function eventoLabel(e: Evento): string {
  switch (e) {
    case 'confirmada':
      return 'Confirmada como problema real';
    case 'falso_positivo':
      return 'Marcada como falso positivo';
    case 'parecer':
      return 'Parecer atualizado';
    case 'reaberta':
      return 'Reaberta para investiga\u00e7\u00e3o';
  }
}

function prioridadeDe(severidade: string): 'low' | 'medium' | 'high' | 'urgent' {
  if (severidade === 'critica') return 'urgent';
  if (severidade === 'alta') return 'high';
  if (severidade === 'baixa') return 'low';
  return 'medium';
}

// Falso positivo é decisão final: a tarefa nasce (ou vai) como cancelada. O
// motivo tem que estar na lista do quadro (tarefas_conferir_fechamento).
const MOTIVO_CANCELAMENTO = 'Falso positivo';

Deno.serve(
  withEdgeObservability('sincronizar-anomalia-bitrix24', async (req) => {
    const corsHeaders = corsHeadersPara(req);

    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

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
      const atorId = String(claimsData.claims.sub ?? '');

      const _raw = await req.json();
      const _v = await validateContract(_SyncAnomSchema, _raw, req);
      if (!_v.success) return _v.response;
      // anomaliaId (uuid) e evento (enum) são obrigatórios no schema: falta de
      // campo já sai como 422 com `fields` (E-157).
      const body = _v.data as unknown as ReqBody;

      // Service role para ler a anomalia e o histórico da tarefa sem depender
      // das policies de leitura do app.
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabaseAdmin = createClient(supabaseUrl, serviceKey);
      const { data: anomalia, error: anomErr } = await supabaseAdmin
        .from('anomalias_detectadas')
        .select('*')
        .eq('id', body.anomaliaId)
        .maybeSingle();
      if (anomErr || !anomalia) {
        return problem(req, 'NOT_FOUND', 'Anomalia não encontrada');
      }

      const tipoLabel = TIPO_LABEL[anomalia.tipo_anomalia] ?? anomalia.tipo_anomalia;
      const titulo = `[Anomalia] ${tipoLabel} · ${anomalia.severidade}`;
      // FIN-18: tarefa é registro operacional. Vai identificador, severidade e
      // status; o texto do parecer fica no sistema.
      const descricao =
        `${anomalia.descricao ?? tipoLabel}\n\n` +
        `Severidade: ${anomalia.severidade}\n` +
        `Status: ${anomalia.status}\n` +
        `Detectada em: ${new Date(anomalia.detectada_em).toLocaleString('pt-BR')}\n\n` +
        `Evento: ${eventoLabel(body.evento)}`;

      const etiquetas = ['anomalia', anomalia.tipo_anomalia, anomalia.severidade];
      const prioridade = prioridadeDe(anomalia.severidade);
      const cancelada = body.evento === 'falso_positivo';
      const statusNovo = cancelada ? ('cancelled' as const) : ('todo' as const);
      const motivoCancelamento = cancelada ? MOTIVO_CANCELAMENTO : null;

      let taskId = (anomalia.tarefa_id as string | null) ?? null;
      let action: 'created' | 'updated' = taskId ? 'updated' : 'created';

      if (taskId) {
        const { data: atual, error: errAtual } = await supabaseAdmin
          .from('tarefas')
          .select('id, status')
          .eq('id', taskId)
          .maybeSingle();
        if (errAtual) throw new Error(`tarefa: ${errAtual.message}`);
        if (!atual) taskId = null;
      }

      if (taskId) {
        // Reaberta depois de concluída/cancelada volta para a fila do time.
        const reabrir = body.evento === 'reaberta';
        const { error: errUpd } = await supabaseAdmin
          .from('tarefas')
          .update({
            titulo,
            prioridade,
            etiquetas,
            status: statusNovo,
            motivo_cancelamento: motivoCancelamento,
            ...(reabrir ? { responsavel_id: null } : {}),
          })
          .eq('id', taskId);
        if (errUpd) throw new Error(`tarefa: ${errUpd.message}`);
        await supabaseAdmin
          .from('anomalias_detectadas')
          .update({ tarefa_id: taskId })
          .eq('id', anomalia.id);
      } else {
        const { data: nova, error: errIns } = await supabaseAdmin
          .from('tarefas')
          .insert({
            sistema: 'finance',
            tipo: 'revisar_anomalia',
            titulo,
            descricao,
            criado_por_id: atorId || null,
            time_id: TIME_ID,
            status: statusNovo,
            prioridade,
            etiquetas,
            origem_evento: `anomalia.${body.evento}`,
            ref_tipo: REF_TIPO,
            ref_id: anomalia.id,
            conclusao: 'manual',
            motivo_cancelamento: motivoCancelamento,
            chave_idempotencia: `${REF_TIPO}:${anomalia.id}`,
          })
          .select('id')
          .single();
        if (errIns || !nova) throw new Error(`tarefa: ${errIns?.message ?? 'sem id'}`);
        taskId = nova.id as string;
        action = 'created';
        await supabaseAdmin
          .from('anomalias_detectadas')
          .update({ tarefa_id: taskId })
          .eq('id', anomalia.id);
      }

      // Histórico da revisão: a tarefa guarda o evento da anomalia.
      const { error: errEvento } = await supabaseAdmin.from('tarefa_eventos').insert({
        tarefa_id: taskId,
        tipo: `anomalia.${body.evento}`,
        versao: 0,
        autor_id: null,
        dados: {
          anomalia_id: anomalia.id,
          evento: body.evento,
          severidade: anomalia.severidade,
          status_anomalia: anomalia.status,
          ator_id: atorId || null,
        },
      });
      if (errEvento) {
        log.warn('[sincronizar-anomalia-bitrix24] historian da tarefa falhou', {
          error_message: mensagemErro(errEvento.message),
        });
      }

      return new Response(JSON.stringify({ success: true, taskId, action, sistema: 'finance' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      log.error('[sincronizar-anomalia-bitrix24] error', {
        error_message: mensagemErro(msg),
      });
      await segundoPlano(log.flush());
      return problem(req, 'INTERNAL', 'Erro ao registrar a tarefa da anomalia');
    }
  })
);
