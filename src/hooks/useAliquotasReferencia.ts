// Leitura do catálogo oficial de alíquotas de referência (IBS/CBS) por ano.
import { useQuery } from '@tanstack/react-query';
import {
  buscarAliquotasReferencia,
  resumirAliquotasReferencia,
  type ResumoAliquotaReferencia,
} from '@/lib/tributario/catalogos/aliquotas-referencia';

export function useAliquotasReferencia(ano: number) {
  return useQuery({
    queryKey: ['aliquotas-referencia', ano],
    queryFn: () => buscarAliquotasReferencia(ano),
    staleTime: 1000 * 60 * 30,
  });
}

/** Resumo (CBS, IBS estadual e média municipal) do ano pedido. */
export function useResumoAliquotaReferencia(
  ano: number
): ResumoAliquotaReferencia & { isLoading: boolean; isError: boolean } {
  const { data, isLoading, isError } = useAliquotasReferencia(ano);
  return {
    ...resumirAliquotasReferencia(data ?? [], ano),
    isLoading,
    isError,
  };
}
