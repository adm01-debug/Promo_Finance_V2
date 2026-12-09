import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import type { MovimentoRazaoBruto } from '@/lib/contabil/livro-razao';
import { periodoRazaoValido } from '@/lib/contabil/livro-razao';

const movimentoSchema = z.object({
  data_lancamento: z.string(),
  descricao: z.string().nullable(),
  tipo: z.string().nullable(),
  valor: z.union([z.number(), z.string()]).nullable(),
});

const movimentosSchema = z.array(movimentoSchema);

export interface UseLivroRazaoParams {
  empresaId?: string;
  contaId?: string;
  dataInicio: string;
  dataFim: string;
}

/**
 * Movimentos de uma conta no período (`fn_livro_razao`, RLS por empresa).
 * O saldo anterior vem do balancete (`useBalancete`) e o saldo corrente é
 * calculado em `calcularLivroRazao` — nada de saldo acumulado vindo do banco.
 */
export function useLivroRazao({ empresaId, contaId, dataInicio, dataFim }: UseLivroRazaoParams) {
  return useQuery<MovimentoRazaoBruto[]>({
    queryKey: ['livro-razao', empresaId, contaId, dataInicio, dataFim],
    enabled: Boolean(empresaId && contaId && periodoRazaoValido(dataInicio, dataFim)),
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fn_livro_razao', {
        p_empresa_id: empresaId as string,
        p_conta_id: contaId as string,
        p_data_inicio: dataInicio,
        p_data_fim: dataFim,
      });
      if (error) throw new Error(error.message);
      const parsed = movimentosSchema.safeParse(data ?? []);
      if (!parsed.success) throw new Error('Retorno do Livro Razão em formato inesperado.');
      return parsed.data;
    },
  });
}
