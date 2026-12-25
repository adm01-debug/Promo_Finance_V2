import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { useLogAudit } from './useAuditLog';

export type EventoAnomalia = 'confirmada' | 'falso_positivo' | 'parecer' | 'reaberta';

/** Nome antigo mantido: `AnomaliasList` importa `EventoAnomalia`. */
export type EventoAnomalia = EventoBitrix;

interface SyncResponse {
  success?: boolean;
  skipped?: boolean;
  reason?: string;
  // Compatibilidade: o contrato antigo expunha taskId/taskUrl/action.
  taskId?: string;
  taskUrl?: string;
  action?: 'created' | 'updated';
  registroId?: string;
  registroUrl?: string;
  criado?: boolean;
}

<<<<<<< HEAD
const SKIPPED_FLAG = 'bitrix24-anomalia-skipped-warned';

const TIPO_LABEL: Record<string, string> = {
  movimentacao_outlier: 'Movimentação atípica',
  pagamento_duplicado: 'Pagamento duplicado',
  conta_pagar_alta: 'Conta a pagar alta',
  conciliacao_atrasada: 'Conciliação atrasada',
  mudanca_regime_brusca: 'Variação brusca de regime',
};

const STATUS_POR_EVENTO: Record<
  EventoBitrix,
  'aberto' | 'em_andamento' | 'concluido' | 'cancelado'
> = {
  confirmada: 'em_andamento',
  parecer: 'em_andamento',
  reaberta: 'aberto',
  falso_positivo: 'cancelado',
};

const PRIORIDADE_POR_SEVERIDADE: Record<string, 'baixa' | 'media' | 'alta' | 'urgente'> = {
  critica: 'urgente',
  alta: 'alta',
  media: 'media',
  baixa: 'baixa',
};

function eventoLabel(e: EventoBitrix): string {
  switch (e) {
    case 'confirmada':
      return 'Confirmada como problema real';
    case 'falso_positivo':
      return 'Marcada como falso positivo';
    case 'parecer':
      return 'Parecer atualizado';
    case 'reaberta':
      return 'Reaberta para investigação';
  }
}

/**
 * Registra a revisão da anomalia no Registro Operacional nativo (substitui a
 * antiga tarefa no Bitrix24). Um registro por anomalia: eventos seguintes
 * atualizam o mesmo fato e acrescentam a linha na timeline.
=======
/**
 * RB-022: a revisão da anomalia abre/atualiza uma Tarefa no módulo de tarefas do
 * próprio sistema. Hook e edge mantêm o nome `...Bitrix` só para o app e o deploy
 * não mudarem junto; nenhum dos dois fala mais com o Bitrix24.
>>>>>>> f9be9040e (feat(bitrix24): substitui Bitrix24 por tarefas e registro operacional nativos)
 */
export function useSincronizarAnomaliaBitrix() {
  const audit = useLogAudit();

  return useMutation<SyncResponse, Error, { anomaliaId: string; evento: EventoAnomalia }>({
    mutationFn: async ({ anomaliaId, evento }) => {
      const { data: anomalia, error: anomErr } = await supabase
        .from('anomalias_detectadas')
        .select('id, empresa_id, tipo_anomalia, severidade, status, valor_envolvido, detectada_em')
        .eq('id', anomaliaId)
        .maybeSingle();
      if (anomErr) throw anomErr;
      if (!anomalia) throw new Error('Anomalia não encontrada');

<<<<<<< HEAD
      const empresaId = (anomalia as { empresa_id?: string | null }).empresa_id;
      if (!empresaId) {
        const pulado: SyncResponse = {
          success: false,
          skipped: true,
          reason: 'Anomalia sem empresa vinculada',
        };
        if (typeof sessionStorage !== 'undefined' && !sessionStorage.getItem(SKIPPED_FLAG)) {
          toast.info('Anomalia sem empresa vinculada — revisão não entrou no Registro Operacional');
          sessionStorage.setItem(SKIPPED_FLAG, '1');
        }
        return pulado;
      }

      const tipoAnomalia = (anomalia.tipo_anomalia as string | null) ?? 'anomalia';
      const tipoLabel = TIPO_LABEL[tipoAnomalia] ?? tipoAnomalia;
      const severidade = (anomalia.severidade as string | null) ?? 'media';
      const titulo = `[Anomalia] ${tipoLabel} — ${severidade}`;
      const resumo = `Evento: ${eventoLabel(evento)}`;

      const { data, error } = await supabase.functions.invoke<SyncResponse>(
        'registro-operacional',
        {
          body: {
            tipo: 'anomalia.revisada',
            empresaId,
            titulo,
            resumo,
            status: STATUS_POR_EVENTO[evento],
            prioridade: PRIORIDADE_POR_SEVERIDADE[severidade] ?? 'media',
            origemTabela: 'anomalias_detectadas',
            origemId: anomaliaId,
            valor: typeof anomalia.valor_envolvido === 'number' ? anomalia.valor_envolvido : null,
            dados: {
              anomaliaId,
              evento,
              tipoAnomalia,
              severidade,
              statusAnomalia: anomalia.status ?? null,
              detectadaEm: anomalia.detectada_em ?? null,
              drillUrl: `/admin/insights-ia/anomalia/${anomaliaId}`,
            },
          },
        }
      );
      if (error) throw error;
      if (!(data as { success?: boolean } | null)?.success)
        throw new Error('Falha ao registrar a revisão da anomalia');

      const result: SyncResponse = data ?? {};
      const registroId = result.registroId ?? result.taskId;
      const criado = result.criado === true || result.action === 'created';

      toast.success(
        criado
          ? `Revisão registrada no Registro Operacional (#${String(registroId).slice(0, 8)})`
          : `Revisão atualizada no Registro Operacional (#${String(registroId).slice(0, 8)})`
      );
      audit
        .mutateAsync({
          action: 'UPDATE',
          tableName: 'anomalias_detectadas',
          recordId: anomaliaId,
          details: `REGISTRO_OPERACIONAL: evento=${evento} registro=${registroId} action=${criado ? 'created' : 'updated'}`,
        })
        .catch((e) =>
          logger.error(
            '[auditoria] falha ao registrar revisão no Registro Operacional',
            anomaliaId,
            e
          )
        );
=======
      if (result.success && result.taskId) {
        toast.success(
          result.action === 'created' ? 'Tarefa da revisão criada' : 'Tarefa da revisão atualizada'
        );
        audit
          .mutateAsync({
            action: 'UPDATE',
            tableName: 'anomalias_detectadas',
            recordId: anomaliaId,
            details: `TAREFA_REVISAO: evento=${evento} task=${result.taskId} action=${result.action ?? ''}`,
          })
          .catch((e) =>
            logger.error('[auditoria] falha ao registrar tarefa da anomalia', anomaliaId, e)
          );
      }
>>>>>>> f9be9040e (feat(bitrix24): substitui Bitrix24 por tarefas e registro operacional nativos)

      return {
        ...result,
        taskId: registroId,
        taskUrl: result.registroUrl,
        action: criado ? 'created' : 'updated',
      };
    },
    onError: (e) => {
      // Não bloqueia a UX — apenas avisa
<<<<<<< HEAD
      toast.error(`Falha ao registrar a revisão da anomalia: ${e.message}`);
=======
      toast.error(`Falha ao registrar a tarefa da anomalia: ${e.message}`);
>>>>>>> f9be9040e (feat(bitrix24): substitui Bitrix24 por tarefas e registro operacional nativos)
    },
  });
}
