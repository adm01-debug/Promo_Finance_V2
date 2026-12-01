import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { exigirEmpresa } from '@/lib/escopoEmpresa';

export function useRegimesEspeciaisEmpresa(empresaId?: string) {
  return useQuery({
    queryKey: ['regimes-especiais-empresa', empresaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('regimes_especiais_empresa')
        .select('*')
        .eq('empresa_id', exigirEmpresa(empresaId))
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!empresaId,
  });
}

export function useUpdateRegimeEspecial() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...data
    }: {
      id: string;
      ativo?: boolean;
      reducao_aliquota?: number;
    }) => {
      const { error } = await supabase
        .from('regimes_especiais_empresa')
        .update({
          ativo: data.ativo,
          reducao_cbs: data.reducao_aliquota,
          reducao_ibs: data.reducao_aliquota,
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['regimes-especiais-empresa'] });
      toast.success('Regime especial atualizado!');
    },
    onError: (e: Error) => toast.error(`Erro: ${e.message}`),
  });
}
