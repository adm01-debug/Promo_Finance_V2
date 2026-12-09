import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import type { AcaoBloqueio } from '@/lib/duplicidade/bloqueios';

interface ResolverBloqueioArgs {
  id: string;
  acao: AcaoBloqueio;
  observacao: string | null;
}

interface RespostaRpc {
  data: unknown;
  error: { message: string } | null;
}

/**
 * Libera ou confirma um bloqueio pela RPC `resolver_bloqueio_duplicidade`
 * (migration 20261214110000): o authenticated não tem UPDATE direto na tabela.
 * A RPC é nova e `types.ts` é gerado, então a chamada é tipada à mão.
 */
export function useResolverBloqueio() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, acao, observacao }: ResolverBloqueioArgs) => {
      const cliente = supabase as unknown as {
        rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<RespostaRpc>;
      };
      const { error } = await cliente.rpc('resolver_bloqueio_duplicidade', {
        p_bloqueio_id: id,
        p_acao: acao,
        p_observacao: observacao,
      });
      if (error) throw new Error(error.message);
      return acao;
    },
    onSuccess: (acao) => {
      void queryClient.invalidateQueries({ queryKey: ['bloqueios-duplicidade'] });
      toast.success(
        acao === 'liberar'
          ? 'Bloqueio liberado e registrado.'
          : 'Duplicidade confirmada: o bloqueio permanece.'
      );
    },
    onError: (error: Error) => {
      logger.error('Erro ao resolver bloqueio de duplicidade:', error);
      toast.error(error.message || 'Não foi possível atualizar o bloqueio.');
    },
  });
}
