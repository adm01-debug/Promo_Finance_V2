import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { useLogAudit } from './useAuditLog';

export type EventoAnomalia = 'confirmada' | 'falso_positivo' | 'parecer' | 'reaberta';


interface SyncResponse {
  success?: boolean;
  skipped?: boolean;
  reason?: string;
  taskId?: string;
  taskUrl?: string;
  action?: 'created' | 'updated';
}

/**
 * RB-022: a revisão da anomalia abre/atualiza uma Tarefa no módulo de tarefas do
 * próprio sistema. Hook e edge mantêm o nome `...Bitrix` só para o app e o deploy
 * não mudarem junto; nenhum dos dois fala mais com o Bitrix24.
 */
export function useSincronizarAnomaliaBitrix() {
  const audit = useLogAudit();

  return useMutation<SyncResponse, Error, { anomaliaId: string; evento: EventoAnomalia }>({
    mutationFn: async ({ anomaliaId, evento }) => {
      const { data, error } = await supabase.functions.invoke<SyncResponse>(
        'sincronizar-anomalia-bitrix24',
        { body: { anomaliaId, evento } }
      );
      if (error) throw error;
      const result: SyncResponse = data ?? {};

      if (result.success && result.taskId) {
        toast.success(
          result.action === 'created'
            ? 'Tarefa da revisão criada'
            : 'Tarefa da revisão atualizada'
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

      return result;
    },
    onError: (e) => {
      // Não bloqueia a UX — apenas avisa
      toast.error(`Falha ao registrar a tarefa da anomalia: ${e.message}`);
    },
  });
}