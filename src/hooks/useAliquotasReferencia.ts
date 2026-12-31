import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  resumirAliquotasReferencia,
  type AliquotaReferencia,
  type ResumoAliquotaReferencia,
  type TributoAliquotaReferencia,
} from '@/lib/tributario/catalogos/aliquotas-referencia';

// Leitura do cat?logo fica aqui, n?o no m?dulo puro (M11 l? sem Supabase).
async function buscarAliquotasReferencia(ano: number): Promise<AliquotaReferencia[]> {
  const { data, error } = await supabase
    .from('catalogo_aliquota_referencia')
    .select('tributo, uf, municipio_ibge, aliquota, fonte, carregado_em')
    .eq('ano', ano);

  if (error) throw error;

  return (data ?? [])
    .map((linha) => ({
      tributo: linha.tributo as TributoAliquotaReferencia,
      uf: linha.uf,
      municipio_ibge: linha.municipio_ibge,
      aliquota: Number(linha.aliquota) || 0,
      fonte: linha.fonte ?? null,
      carregadoEm: linha.carregado_em ?? null,
    }))
    .filter((linha) => linha.aliquota > 0);
}

export function useAliquotasReferencia(ano: number) {
  return useQuery({
    queryKey: ['aliquotas-referencia', ano],
    queryFn: () => buscarAliquotasReferencia(ano),
    staleTime: 1000 * 60 * 30,
  });
}

/** Resumo (CBS, IBS estadual e m?dia municipal) do ano pedido. */
export function useResumoAliquotaReferencia(
  ano: number
): ResumoAliquotaReferencia & { isLoading: boolean; isError: boolean; refetch: () => unknown } {
  const { data, isLoading, isError, refetch } = useAliquotasReferencia(ano);
  return {
    ...resumirAliquotasReferencia(data ?? [], ano),
    isLoading,
    isError,
    refetch,
  };
}
