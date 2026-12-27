import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

// Singleton channel — o hook é chamado em múltiplos componentes (Sidebar,
// MobileBottomNav, Dashboard). Usar um único channel compartilhado evita
// o erro "cannot add postgres_changes callbacks after subscribe()" que
// acontecia quando cada mount registrávamos um channel com o mesmo nome.
let sharedChannel: RealtimeChannel | null = null;
let subscriberCount = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

/** Espera antes de reassinar depois de uma queda de assinatura. */
const RECONNECT_DELAY_MS = 5000;

const cancelReconnect = () => {
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
};

const releaseChannel = () => {
  cancelReconnect();
  if (sharedChannel && subscriberCount === 0) {
    // removeChannel (e não unsubscribe): o canal sai do mapa do cliente.
    const canal = sharedChannel;
    sharedChannel = null;
    supabase.removeChannel(canal);
  }
};

const ensureChannel = (queryClient: ReturnType<typeof useQueryClient>): RealtimeChannel => {
  if (sharedChannel) return sharedChannel;

  const channel = supabase.channel('aprovacoes-pendentes-realtime').on(
    'postgres_changes',
    {
      event: '*',
      schema: 'public',
      table: 'solicitacoes_aprovacao',
    },
    () => {
      // O canal só avisa que algo mudou; a query é a fonte única do número.
      queryClient.invalidateQueries({ queryKey: ['aprovacoes-pendentes-count'] });
      queryClient.invalidateQueries({ queryKey: ['solicitacoes-pendentes'] });
    }
  );

  sharedChannel = channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      cancelReconnect();
      return;
    }
    if (status !== 'CHANNEL_ERROR' && status !== 'TIMED_OUT' && status !== 'CLOSED') return;
    // Canal morto sem sinal: remove, zera o singleton e reassina uma vez, com
    // backoff, só se ainda há assinante montado.
    // Zera antes de remover: removeChannel dispara CLOSED neste mesmo callback
    // e, com o singleton ainda apontando para o canal, a chamada se repetia
    // até estourar a pilha.
    if (sharedChannel === channel) {
      sharedChannel = null;
      supabase.removeChannel(channel);
    }
    if (subscriberCount > 0 && reconnectTimer === null) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (subscriberCount > 0) ensureChannel(queryClient);
      }, RECONNECT_DELAY_MS);
    }
  });
  return sharedChannel;
};

export const useAprovacoesPendentesCount = () => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['aprovacoes-pendentes-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('solicitacoes_aprovacao')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pendente');

      if (error) throw error;
      return count || 0;
    },
    refetchInterval: 30000, // fallback quando o canal está caído
  });

  useEffect(() => {
    subscriberCount += 1;
    ensureChannel(queryClient);

    return () => {
      subscriberCount -= 1;
      if (subscriberCount <= 0) {
        subscriberCount = 0;
        releaseChannel();
      }
    };
  }, [queryClient]);

  return {
    count: query.data ?? 0,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
};
