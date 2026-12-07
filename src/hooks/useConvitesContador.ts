import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { COLUNAS_CONVITE_LISTA, type ConviteContador } from '@/lib/tributario/convites-contador';

export const CONVITES_CONTADOR_KEY = 'convites-contador';

/** Lista os convites da empresa (sem token). A RLS limita a admin/financeiro. */
export function useConvitesContador(empresaId: string | null | undefined, habilitado = true) {
  return useQuery({
    queryKey: [CONVITES_CONTADOR_KEY, empresaId ?? null],
    enabled: habilitado && !!empresaId,
    queryFn: async (): Promise<ConviteContador[]> => {
      const { data, error } = await supabase
        .from('convites_contador')
        .select(COLUNAS_CONVITE_LISTA)
        .eq('empresa_id', empresaId as string)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Revoga o convite (UPDATE de revoked_at, permitido pela policy convites_contador_revogar). */
export function useRevogarConviteContador() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (conviteId: string) => {
      const { data, error } = await supabase
        .from('convites_contador')
        .update({ revoked_at: new Date().toISOString(), status: 'revogado' })
        .eq('id', conviteId)
        .is('revoked_at', null)
        .select('id');
      if (error) throw error;
      // A RLS não devolve erro quando nega: 0 linhas = nada foi revogado.
      if (!data || data.length === 0) throw new Error('Convite não encontrado ou sem permissão');
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: [CONVITES_CONTADOR_KEY] }),
  });
}
