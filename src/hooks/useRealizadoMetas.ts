import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  resumirRealizadoPorPeriodo,
  type MovimentoPeriodo,
  type ResumoMetasPeriodo,
} from '@/lib/metas-realizado';

/**
 * Realizado das metas: soma as transações bancárias do mês de referência.
 * `transacoes_bancarias.data` é `date`, então o filtro por ano/mês usa a
 * string `YYYY-MM-01` como limite inferior e o mês seguinte como exclusivo.
 */
export function useRealizadoMetas(ano: number, mes: number) {
  const mesInicio = `${ano}-${String(mes).padStart(2, '0')}-01`;
  const proximoAno = mes === 12 ? ano + 1 : ano;
  const proximoMes = mes === 12 ? 1 : mes + 1;
  const mesFim = `${proximoAno}-${String(proximoMes).padStart(2, '0')}-01`;

  return useQuery<ResumoMetasPeriodo>({
    queryKey: ['metas-realizado', ano, mes],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('transacoes_bancarias')
        .select('data, tipo, valor')
        .gte('data', mesInicio)
        .lt('data', mesFim)
        .is('deleted_at', null);
      if (error) throw error;
      return resumirRealizadoPorPeriodo((data || []) as MovimentoPeriodo[], ano, mes);
    },
    staleTime: 1000 * 60 * 5,
  });
}
