import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useDebounce } from '@/hooks/useDebounce';

/**
 * Sigla sugerida para o nome da empresa (`gerar_sigla_empresa`).
 * Função pura do banco (sem dados da empresa); o resultado é só sugestão.
 */
export function useSiglaSugerida(nome: string, habilitado: boolean) {
  const nomeEstavel = useDebounce(nome.trim(), 400);
  return useQuery<string>({
    queryKey: ['empresas', 'sigla-sugerida', nomeEstavel],
    enabled: habilitado && nomeEstavel.length >= 2,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('gerar_sigla_empresa', { _nome: nomeEstavel });
      if (error) throw new Error(error.message);
      return typeof data === 'string' ? data : '';
    },
  });
}
