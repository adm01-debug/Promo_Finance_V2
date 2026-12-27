import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { queryKeys } from '@/lib/query-keys';
import { useDebounce } from '@/hooks/useDebounce';
import { normalizarDocumento } from '@/lib/singuWeb';

export interface FornecedorDoFinance {
  id: string;
  razao_social: string;
  cnpj: string | null;
}

export interface FornecedorDoSingu {
  singu_empresa_id: string;
  nome: string;
  documento: string | null;
  cidade: string | null;
  estado: string | null;
}

interface BuscaSingu {
  /** A lista de fornecedores do Singu já chegou ao Finance. */
  recebido: boolean;
  itens: FornecedorDoSingu[];
}

/** Procura o fornecedor entre os já usados na empresa e na lista que vem do Singu. */
export function useBuscaFornecedor(empresaId: string | null | undefined, termo: string) {
  const busca = useDebounce(termo.trim(), 300);
  return useQuery({
    queryKey: ['fornecedor-da-conta', empresaId, busca],
    enabled: !!empresaId && busca.length >= 2,
    queryFn: async () => {
      const empresa = empresaId as string;
      // Vírgula, parêntese, aspas e curinga têm significado no filtro do PostgREST.
      const seguro = busca.replace(/[,()"\\%*]/g, ' ').trim();
      const documento = normalizarDocumento(busca);
      const filtros = [`razao_social.ilike."%${seguro}%"`, `nome_fantasia.ilike."%${seguro}%"`];
      if (documento.length >= 4 && /^\d/.test(documento)) {
        filtros.push(`cnpj.ilike."${documento}%"`, `cnpj.ilike."${seguro}%"`);
      }
      const [locais, singu] = await Promise.all([
        supabase
          .from('fornecedores')
          .select('id, razao_social, cnpj')
          .eq('empresa_id', empresa)
          .eq('ativo', true)
          .is('deleted_at', null)
          .or(filtros.join(','))
          .order('razao_social')
          .limit(10),
        supabase.rpc('buscar_fornecedor_do_singu', { p_empresa_id: empresa, p_termo: busca }),
      ]);
      if (locais.error) throw locais.error;
      if (singu.error) throw singu.error;
      return {
        locais: (locais.data ?? []) as FornecedorDoFinance[],
        singu: singu.data as unknown as BuscaSingu,
      };
    },
  });
}

/** Liga a empresa escolhida no Singu e devolve o fornecedor que a conta usa. */
export function useUsarFornecedorDoSingu() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (p: { empresaId: string; singuEmpresaId: string }) => {
      const { data, error } = await supabase.rpc('usar_fornecedor_do_singu', {
        p_empresa_id: p.empresaId,
        p_singu_empresa_id: p.singuEmpresaId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.fornecedores.all() });
    },
  });
}
