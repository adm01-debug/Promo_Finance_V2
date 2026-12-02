import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';

type AuditAction =
  | 'INSERT'
  | 'UPDATE'
  | 'DELETE'
  | 'LOGIN'
  | 'LOGOUT'
  | 'EXPORT'
  | 'APPROVE'
  | 'REJECT';

export function useLogAudit() {
  const queryClient = useQueryClient();
  return useMutation({
    // Auditoria é best-effort: os chamadores seguem com a ação principal e
    // engolem a falha (`.catch(() => undefined)`). Sem toast global, que
    // diria "Não foi possível concluir a operação" de uma ação que deu certo.
    meta: { silenciarErroGlobal: true },
    mutationFn: async (params: {
      action: AuditAction;
      tableName: string;
      recordId: string;
      oldData?: Record<string, unknown>;
      newData?: Record<string, unknown>;
      details?: string;
    }) => {
      const { data, error } = await supabase.rpc('log_audit', {
        p_action: params.action,
        p_table_name: params.tableName,
        p_record_id: params.recordId,
        p_old_data: (params.oldData ?? null) as never,
        p_new_data: (params.newData ?? null) as never,
        p_details: params.details,
      });
      if (error) throw error;
      return data;
    },
    // O registro novo aparece no log de auditoria, no histórico de versões e
    // na trilha do sistema sem recarregar (E-054).
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      void queryClient.invalidateQueries({ queryKey: ['audit_logs'] });
      void queryClient.invalidateQueries({ queryKey: ['trilha-auditoria'] });
    },
    onError: (error, params) => {
      logger.warn('Falha ao registrar auditoria', { error, tableName: params.tableName });
    },
  });
}
