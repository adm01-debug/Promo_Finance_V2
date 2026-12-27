import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import { logger } from '@/lib/logger';

export interface AvisosExternosSituacao {
  saindo: boolean;
  sem_sair_desde: string | null;
  tentativas: number;
  ultimo_que_saiu: string | null;
}

const CHAVE = ['avisos-externos-situacao'] as const;
/** Tempo para o aviso de teste sair e o resultado ser gravado. */
const ESPERA_TESTE_MS = 15_000;

export function useAvisosExternos() {
  return useQuery({
    queryKey: CHAVE,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<AvisosExternosSituacao> => {
      const { data, error } = await supabaseDyn.rpc('avisos_externos_situacao', {});
      if (error) throw error;
      return data as unknown as AvisosExternosSituacao;
    },
  });
}

/** Manda um aviso de teste pelo mesmo caminho dos de verdade e relê a situação. */
export function useTestarAvisoExterno() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabaseDyn.rpc('testar_aviso_externo', {});
      if (error) throw error;
      await new Promise((ok) => setTimeout(ok, ESPERA_TESTE_MS));
      await queryClient.invalidateQueries({ queryKey: CHAVE });
      return queryClient.getQueryData<AvisosExternosSituacao>(CHAVE);
    },
    onSuccess: (situacao) =>
      situacao?.saindo
        ? toast.success('O aviso de teste saiu')
        : toast.error('O aviso de teste não saiu. A chave ainda não vale.'),
    onError: (error) => {
      logger.error('[useAvisosExternos] falha no teste do aviso:', error);
      toast.error(
        (error as { code?: string }).code === '22023'
          ? 'Espere um minuto para testar de novo'
          : 'Não foi possível testar o aviso'
      );
    },
  });
}
