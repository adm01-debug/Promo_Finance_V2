import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { rbt12PorEmpresa } from '@/lib/tributario/rbt12-por-empresa';

/**
 * RBT12 mais recente de cada empresa, lido de `regimes_simulados`.
 *
 * `public.empresas` não guarda receita bruta; quem grava o RBT12 é a simulação
 * de regime tributário. Sem esse dado a sugestão de CNPJ ignora o sublimite do
 * Simples (`recomendar-empresa.ts`), que é o critério que mais muda a resposta.
 */
export function useRbt12PorEmpresa() {
  return useQuery({
    queryKey: queryKeys.empresas.rbt12(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('regimes_simulados')
        .select('empresa_id, rbt12, data_simulacao')
        .order('data_simulacao', { ascending: false });
      if (error) throw error;
      return rbt12PorEmpresa(data ?? []);
    },
    staleTime: STALE_TIMES.static,
  });
}
