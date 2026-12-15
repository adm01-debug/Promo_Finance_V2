import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';

/**
 * Subscribes to realtime INSERT events on the alertas table.
 * When a new alert arrives, it invalidates relevant queries and shows a toast.
 *
 * Escopo de empresa (E-045): o canal só é assinado com empresa ativa e filtra
 * `empresa_id` no servidor; o handler ainda descarta payload de outra empresa,
 * para alerta de A não gerar toast em B.
 */
export function useRealtimeAlertas() {
  const queryClient = useQueryClient();
  const { currentEmpresaId } = useEmpresaScope();

  useEffect(() => {
    if (!currentEmpresaId) return;
    const channel = supabase
      .channel(`alertas-realtime-${Math.random().toString(36).slice(2, 8)}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'alertas',
          filter: `empresa_id=eq.${currentEmpresaId}`,
        },
        (payload) => {
          if (!payload.new) return;
          if ((payload.new as { empresa_id?: string }).empresa_id !== currentEmpresaId) return;

          // Invalidate queries so badge counts update
          queryClient.invalidateQueries({ queryKey: ['alertas'] });
          queryClient.invalidateQueries({ queryKey: ['alertas-nao-lidos-count'] });
          queryClient.invalidateQueries({ queryKey: ['alertas-tributarios-count'] });

          const alerta = payload.new as {
            titulo?: string;
            prioridade?: string;
            acao_url?: string;
          };

          // Show toast notification for new alerts
          if (alerta.titulo) {
            const isCritico = alerta.prioridade === 'critica' || alerta.prioridade === 'alta';
            toast[isCritico ? 'error' : 'info'](alerta.titulo, {
              action: alerta.acao_url
                ? { label: 'Ver', onClick: () => window.location.assign(alerta.acao_url!) }
                : undefined,
              duration: isCritico ? 8000 : 5000,
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, currentEmpresaId]);
}
