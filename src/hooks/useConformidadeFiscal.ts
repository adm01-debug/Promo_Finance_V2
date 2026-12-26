// Hook: validação de conformidade fiscal
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { todayISOLocal } from '@/lib/formatters';

export interface ConformidadeItem {
  id: string;
  titulo: string;
  descricao: string;
  status: 'aprovado' | 'atencao' | 'reprovado';
  peso: number;
  detalhes?: string;
}

export interface ConformidadeResultado {
  id?: string;
  empresa_id: string;
  periodo: string;
  score: number;
  nivel: 'excelente' | 'bom' | 'atencao' | 'critico';
  total_checks: number;
  checks_aprovados: number;
  itens: ConformidadeItem[];
  gerado_em: string;
}

export function useConformidadeFiscal(
  empresaId?: string,
  periodo?: string
): UseQueryResult<ConformidadeResultado | null> & {
  verificar: UseMutationResult<ConformidadeResultado, Error, void>;
} {
  const qc = useQueryClient();
  const periodoFinal = periodo ?? todayISOLocal().slice(0, 7);
  const queryKey = ['conformidade-fiscal', empresaId, periodoFinal];

  const query = useQuery<ConformidadeResultado | null>({
    queryKey,
    queryFn: async () => {
      if (!empresaId) return null;
      // Buscar último resultado persistido
      const { data: ultimo, error: erroUltimo } = await supabase
        .from('verificacoes_conformidade')
        .select('*')
        .eq('empresa_id', empresaId)
        .eq('periodo', periodoFinal)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (erroUltimo) throw erroUltimo;

      if (ultimo) {
        return {
          id: ultimo.id,
          empresa_id: ultimo.empresa_id ?? empresaId,
          periodo: ultimo.periodo ?? periodoFinal,
          score: ultimo.score ?? 0,
          nivel: ultimo.nivel as ConformidadeResultado['nivel'],
          total_checks: ultimo.total_checks ?? 0,
          checks_aprovados: ultimo.checks_aprovados ?? 0,
          itens: (ultimo.itens ?? []) as unknown as ConformidadeItem[],
          gerado_em: ultimo.created_at ?? '',
        };
      }
      return null;
    },
    enabled: !!empresaId,
    staleTime: 5 * 60 * 1000,
  });

  const verificar = useMutation({
    mutationFn: async () => {
      if (!empresaId) throw new Error('empresa_id obrigatório');
      const { data, error } = await supabase.functions.invoke('verificar-conformidade-fiscal', {
        body: { empresa_id: empresaId, periodo: periodoFinal },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as ConformidadeResultado;
    },
    onSuccess: (data) => {
      qc.setQueryData(queryKey, data);
      toast.success(`Verificação concluída: ${data.score}/100 (${data.nivel})`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return { ...query, verificar } as UseQueryResult<ConformidadeResultado | null> & {
    verificar: UseMutationResult<ConformidadeResultado, Error, void>;
  };
}
