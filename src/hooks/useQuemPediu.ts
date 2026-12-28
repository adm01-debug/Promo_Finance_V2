import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Nome de quem pediu cada aprovação. O banco só responde a quem pode aprovar aquele pedido. */
export function useQuemPediu(solicitacaoIds: string[]) {
  const ids = [...solicitacaoIds].sort();
  return useQuery({
    queryKey: ['quem-pediu-aprovacao', ids],
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('quem_pediu_aprovacao', { p_solicitacoes: ids });
      if (error) throw error;
      return new Map((data ?? []).map((l) => [l.solicitacao_id, l.nome]));
    },
  });
}
