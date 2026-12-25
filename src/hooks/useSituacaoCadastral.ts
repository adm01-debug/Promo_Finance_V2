import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { CnpjaData } from './useCnpjaLookup';

/** Situação cadastral já conhecida do CNPJ, vinda do cache do `cnpja-lookup`. */
export interface SituacaoCadastralConhecida {
  situacao: string | null;
  /** Quando a consulta que originou a situação foi feita. */
  consultadoEm: string | null;
}

/**
 * FIS-35 — mostra a situação cadastral na abertura do cadastro para não faturar
 * para empresa baixada. Lê só o cache (`somenteCache`), então não consome a cota
 * do provedor; sem cache a tela fica sem o selo em vez de consultar sozinha.
 */
export function useSituacaoCadastral(cnpj: string | null | undefined) {
  const digitos = (cnpj || '').replace(/\D/g, '');

  return useQuery<SituacaoCadastralConhecida | null>({
    queryKey: ['situacao-cadastral', digitos],
    enabled: digitos.length === 14,
    staleTime: 30 * 60_000,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('cnpja-lookup', {
        body: { cnpj: digitos, somenteCache: true },
      });
<<<<<<< HEAD
=======
      // Sem cache a edge responde `{ data: null, sem_cache: true }`: nada a mostrar.
>>>>>>> 5f4c22392 (feat(fis35): absorve #1279 — selo de situacao cadastral lido do cache)
      if (error || !data?.data) return null;
      const situacao = (data.data as CnpjaData).situacaoCadastral;
      if (!situacao) return null;
      return { situacao, consultadoEm: (data.cached_at as string | undefined) ?? null };
    },
  });
}
