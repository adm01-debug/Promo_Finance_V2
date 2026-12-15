import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { handleEdgeError } from '@/lib/edge-function-error';
import { useAuth } from '@/hooks/useAuth';
import type { AsaasSyncQueueItem } from './useAsaas.types';
import type { AuditTrailLog } from '@/pages/Asaas.types';
import { invokeAsaas } from './useAsaas.helpers';

type ItemFila = AsaasSyncQueueItem & { last_error: string | null };

/** `sincronizar_pagamento` grava 'completed' e a fila grava 'COMPLETED'/'PENDING'/'FAILED'. */
const normalizarStatus = (status: string | null) => (status ?? '').toUpperCase();

/**
 * Fila de retentativas do Asaas. `asaas_sync_queue` só tem policy para admin
 * (asaas_sync_admin_all/tenant_all): para os demais papéis a consulta nem sai.
 * A fila não tem `empresa_id`; o recorte vem do pagamento (`asaas_payments`).
 */
export function useAsaasFila(empresaId?: string, retryLimit = 5) {
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();

  const { data: syncQueue = [], isLoading } = useQuery({
    queryKey: ['asaas-sync-queue', empresaId, retryLimit],
    queryFn: async (): Promise<ItemFila[]> => {
      if (!empresaId) return [];
      const { data, error } = await supabase
        .from('asaas_sync_queue')
        .select('*, asaas_payments!inner(empresa_id)')
        .eq('asaas_payments.empresa_id', empresaId)
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        payment_id: row.asaas_payment_id,
        attempts: row.attempts ?? 0,
        max_attempts: retryLimit,
        next_retry_at: row.next_retry_at,
        status: normalizarStatus(row.status),
        last_error: row.last_error,
        error_history: Array.isArray(row.error_history)
          ? (row.error_history as Record<string, unknown>[])
          : null,
      }));
    },
    enabled: !!empresaId && isAdmin,
  });

  const reprocessarManual = useMutation({
    mutationFn: async (payload: Record<string, unknown>): Promise<void> => {
      await invokeAsaas('sincronizar_pagamento', {
        payment_id: payload.paymentId,
        reason: payload.reason,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['asaas-sync-queue'] });
      queryClient.invalidateQueries({ queryKey: ['asaas-payments'] });
      queryClient.invalidateQueries({ queryKey: ['asaas-audit-trail'] });
      toast.success('Pagamento sincronizado com o Asaas');
    },
    onError: (e) => handleEdgeError(e, 'Erro ao reprocessar sincronização'),
  });

  const simularBackoff = useMutation({
    mutationFn: () =>
      invokeAsaas<{ simulation?: { tentativa: number; proximo_intervalo_minutos: number }[] }>(
        'simular_backoff',
        { empresa_id: empresaId }
      ),
    onSuccess: (resultado) => {
      const passos = (resultado.simulation ?? [])
        .map((s) => `${s.tentativa}ª: ${Math.round(s.proximo_intervalo_minutos)} min`)
        .join(' · ');
      toast.info(`Intervalos de retentativa: ${passos}`);
    },
    onError: (e) => handleEdgeError(e, 'Erro ao simular retentativas'),
  });

  const queueStats = {
    pendentes: syncQueue.filter((i) => i.status === 'PENDING').length,
    falhas: syncQueue.filter((i) => i.status === 'FAILED').length,
    sucesso: syncQueue.filter((i) => i.status === 'COMPLETED').length,
    total: syncQueue.length,
  };

  return { syncQueue, loadingQueue: isLoading, reprocessarManual, simularBackoff, queueStats };
}

/**
 * Trilha de auditoria de UMA cobrança, escopada pela empresa do pagamento
 * (RLS: admin e financeiro/visualizador da empresa; sem pagamento ⇒ só o ator).
 */
export function useAsaasAuditTrail(empresaId?: string, paymentId?: string | null) {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['asaas-audit-trail', empresaId, paymentId],
    queryFn: async (): Promise<AuditTrailLog[]> => {
      if (!empresaId || !paymentId) return [];
      const { data, error } = await supabase
        .from('asaas_audit_trail')
        .select('*, asaas_payments!inner(empresa_id)')
        .eq('asaas_payments.empresa_id', empresaId)
        .eq('asaas_payment_id', paymentId)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        payment_id: row.asaas_payment_id ?? undefined,
        action: row.action ?? 'evento',
        created_at: row.created_at,
        details:
          row.details && typeof row.details === 'object' && !Array.isArray(row.details)
            ? (row.details as { message?: string })
            : null,
        previous_status: row.previous_status,
        new_status: row.new_status,
      }));
    },
    enabled: !!empresaId && !!paymentId,
  });

  return { logs, isLoading };
}
