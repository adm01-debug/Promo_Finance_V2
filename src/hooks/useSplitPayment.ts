import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { toast } from 'sonner';
import { fracoesCbsIbs } from '@/lib/reforma-tributaria/cronograma-oficial';

export type StatusSplitPayment = 'pendente' | 'processado' | 'repassado' | 'erro';

export interface SplitPaymentTransacao {
  id: string;
  empresa_id: string;
  operacao_id?: string;
  documento_tipo?: string;
  documento_numero?: string;
  documento_chave?: string;
  valor_operacao: number;
  valor_liquido: number;
  cbs_retido: number;
  ibs_retido: number;
  is_retido: number;
  total_retido: number;
  conta_fornecedor?: string;
  conta_cbs?: string;
  conta_ibs?: string;
  conta_is?: string;
  status: StatusSplitPayment;
  data_processamento?: string;
  protocolo?: string;
  erro_mensagem?: string;
  created_at: string;
}

export function useSplitPayment(empresaId?: string) {
  const queryClient = useQueryClient();

  // Buscar transações de split payment
  const { data: transacoes = [], isLoading } = useQuery({
    queryKey: ['split-payment', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      let query = supabase
        .from('split_payment_transacoes')
        .select('*')
        .order('created_at', { ascending: false });

      query = query.eq('empresa_id', exigirEmpresa(empresaId));

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as SplitPaymentTransacao[];
    },
  });

  // Calcular split payment para uma transação
  const calcularSplit = (
    valorTotal: number,
    anoReferencia: number = new Date().getFullYear(),
    temIS: boolean = false,
    aliquotaIS: number = 0
  ) => {
    const aliquotas = fracoesCbsIbs(anoReferencia);

    const cbsRetido = valorTotal * aliquotas.cbs;
    const ibsRetido = valorTotal * aliquotas.ibs;
    const isRetido = temIS ? valorTotal * aliquotaIS : 0;
    const totalRetido = cbsRetido + ibsRetido + isRetido;
    const valorLiquido = valorTotal - totalRetido;

    return {
      valorTotal,
      cbsRetido,
      ibsRetido,
      isRetido,
      totalRetido,
      valorLiquido,
      aliquotas: {
        cbs: aliquotas.cbs,
        ibs: aliquotas.ibs,
        is: temIS ? aliquotaIS : 0,
      },
    };
  };

  // Registrar transação com split payment
  const registrarTransacao = useMutation({
    mutationFn: async ({
      empresaId,
      valorTotal,
      documentoNumero,
      documentoChave,
      operacaoId,
      temIS = false,
      aliquotaIS = 0,
    }: {
      empresaId: string;
      valorTotal: number;
      documentoNumero?: string;
      documentoChave?: string;
      operacaoId?: string;
      temIS?: boolean;
      aliquotaIS?: number;
    }) => {
      const calculo = calcularSplit(valorTotal, new Date().getFullYear(), temIS, aliquotaIS);

      const insertData = {
        empresa_id: empresaId,
        operacao_id: operacaoId,
        documento_numero: documentoNumero,
        documento_chave: documentoChave,
        valor_operacao: valorTotal,
        valor_liquido: calculo.valorLiquido,
        cbs_retido: calculo.cbsRetido,
        ibs_retido: calculo.ibsRetido,
        is_retido: calculo.isRetido,
        total_retido: calculo.totalRetido,
        status: 'pendente' as StatusSplitPayment,
      };

      const { data, error } = await supabase
        .from('split_payment_transacoes')
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return data as SplitPaymentTransacao;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['split-payment'] });
      // Split Payment ainda não está em vigor (ato conjunto pendente): o registro
      // é uma projeção, nunca uma retenção efetiva.
      toast.success('Simulação de Split Payment registrada', {
        description: `Tributos projetados: R$ ${(data.total_retido || 0).toFixed(2)}`,
      });
    },
    onError: (error) => {
      toast.error(
        'Erro ao registrar split payment: ' +
          (error instanceof Error ? error.message : 'Erro desconhecido')
      );
    },
  });

  // Estatísticas
  const estatisticas = {
    totalTransacoes: transacoes.length,
    valorTotalOperacoes: transacoes.reduce((sum, t) => sum + (Number(t.valor_operacao) || 0), 0),
    totalTributosRetidos: transacoes.reduce((sum, t) => sum + (Number(t.total_retido) || 0), 0),
    pendentes: transacoes.filter((t) => t.status === 'pendente').length,
    processados: transacoes.filter((t) => t.status === 'processado').length,
    cbsTotal: transacoes.reduce((sum, t) => sum + (Number(t.cbs_retido) || 0), 0),
    ibsTotal: transacoes.reduce((sum, t) => sum + (Number(t.ibs_retido) || 0), 0),
  };

  return {
    transacoes,
    isLoading,
    estatisticas,
    calcularSplit,
    registrarTransacao,
  };
}

export default useSplitPayment;
