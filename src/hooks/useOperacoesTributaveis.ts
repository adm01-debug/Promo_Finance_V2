import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { toast } from 'sonner';
import { toISOLocal, parseDateOnly } from '@/lib/formatters';
import { REGIMES_ESPECIAIS } from '@/types/reforma-tributaria';
import {
  calcularOperacaoTributavel,
  type TaxasResiduaisPercentuais,
} from '@/lib/reforma-tributaria/calcular-operacao';

export interface OperacaoTributavel {
  id: string;
  empresa_id: string;
  tipo_operacao:
    | 'venda'
    | 'compra'
    | 'servico_prestado'
    | 'servico_tomado'
    | 'importacao'
    | 'exportacao'
    | 'devolucao_venda'
    | 'devolucao_compra';

  // Documento
  documento_tipo: string;
  documento_numero?: string;
  documento_serie?: string;
  documento_chave?: string;
  nota_fiscal_id?: string;

  // Partes
  cliente_id?: string;
  fornecedor_id?: string;
  cnpj_cpf_contraparte?: string;
  nome_contraparte?: string;

  // Localização
  uf_origem?: string;
  uf_destino?: string;

  // Classificação
  cfop?: string;
  ncm?: string;

  // Valores
  valor_operacao: number;
  valor_desconto: number;
  valor_frete: number;
  base_calculo: number;

  // CBS/IBS/IS
  cbs_aliquota: number;
  cbs_valor: number;
  cbs_credito: number;
  ibs_aliquota: number;
  ibs_valor: number;
  ibs_credito: number;
  is_categoria?: string;
  is_aliquota: number;
  is_valor: number;

  // Tributos residuais
  icms_aliquota: number;
  icms_valor: number;
  iss_aliquota: number;
  iss_valor: number;
  pis_aliquota: number;
  pis_valor: number;
  cofins_aliquota: number;
  cofins_valor: number;

  // Regime especial
  regime_especial?: string;
  reducao_aliquota: number;
  isento: boolean;
  motivo_isencao?: string;

  // Split Payment
  split_payment: boolean;
  split_payment_valor: number;

  // Período
  data_operacao: string;
  competencia: string;

  // Controle
  apuracao_id?: string;
  status: 'pendente' | 'processado' | 'erro' | 'cancelado';
  erro_mensagem?: string;

  created_at: string;
  updated_at: string;
}

export interface CreateOperacaoInput {
  empresa_id: string;
  tipo_operacao: OperacaoTributavel['tipo_operacao'];
  documento_tipo: string;
  documento_numero?: string;
  documento_chave?: string;
  nota_fiscal_id?: string;
  cliente_id?: string;
  fornecedor_id?: string;
  cnpj_cpf_contraparte?: string;
  nome_contraparte?: string;
  uf_origem?: string;
  uf_destino?: string;
  cfop?: string;
  ncm?: string;
  valor_operacao: number;
  valor_desconto?: number;
  valor_frete?: number;
  is_categoria?: string;
  /** % do IS informada pelo usuário — a lei não fixa alíquota por categoria (LC 214/2025 arts. 393-400). */
  is_aliquota_customizada?: number;
  regime_especial?: string;
  /**
   * Alíquotas antigas (ICMS/ISS/PIS/COFINS) em percentual (18 = 18%).
   * O cronograma informa só a fração ainda devida; sem a alíquota antiga o
   * residual fica zero em vez de virar um valor inventado.
   */
  taxas_residuais?: TaxasResiduaisPercentuais;
  isento?: boolean;
  motivo_isencao?: string;
  data_operacao: string;
}

// Função para obter alíquota IS — a lei não fixa alíquota por categoria
// (LC 214/2025 arts. 393-400); usa só o que o usuário informar.
function obterAliquotaIS(categoria?: string, aliquotaCustomizada?: number) {
  if (!categoria) return 0;
  return aliquotaCustomizada ?? 0;
}

// Função para obter redução de regime especial
function obterReducaoRegime(regime?: string) {
  if (!regime) return { cbs: 0, ibs: 0 };
  const config = REGIMES_ESPECIAIS.find((r) => r.regime === regime);
  return {
    cbs: (config?.reducaoAliquotaCBS || 0) / 100,
    ibs: (config?.reducaoAliquotaIBS || 0) / 100,
  };
}

export function useOperacoesTributaveis(empresaId?: string) {
  const queryClient = useQueryClient();

  // Buscar operações
  const {
    data: operacoes,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['operacoes_tributaveis', empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      let query = supabase
        .from('operacoes_tributaveis')
        .select('*')
        .order('data_operacao', { ascending: false })
        .limit(500);

      query = query.eq('empresa_id', exigirEmpresa(empresaId));

      const { data, error } = await query;
      if (error) throw error;
      return data as OperacaoTributavel[];
    },
  });

  // Criar operação com cálculo automático
  const criarOperacao = useMutation({
    mutationFn: async (input: CreateOperacaoInput) => {
      // `taxas_residuais` é insumo do cálculo, não coluna da tabela.
      const { taxas_residuais, ...registro } = input;
      const ano = parseDateOnly(input.data_operacao).getFullYear();
      const reducao = obterReducaoRegime(input.regime_especial);

      const baseCalculo = input.valor_operacao - (input.valor_desconto || 0);
      const isento = input.isento || input.tipo_operacao === 'exportacao';

      const calculo = calcularOperacaoTributavel({
        baseCalculo,
        ano,
        isento,
        isAliquotaPercentual: obterAliquotaIS(input.is_categoria, input.is_aliquota_customizada),
        reducaoRegime: reducao,
        taxasResiduais: taxas_residuais,
        gerarCredito: ['compra', 'servico_tomado'].includes(input.tipo_operacao),
        splitPayment: ['venda', 'servico_prestado'].includes(input.tipo_operacao) && ano >= 2026,
      });

      const competencia = input.data_operacao.slice(0, 7) + '-01';

      const { data, error } = await supabase
        .from('operacoes_tributaveis')
        .insert({
          ...registro,
          valor_desconto: input.valor_desconto || 0,
          valor_frete: input.valor_frete || 0,
          base_calculo: baseCalculo,
          ...calculo,
          isento,
          competencia,
          status: 'processado',
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['operacoes_tributaveis'] });
      toast.success('Operação registrada com sucesso');
    },
    onError: (error: Error) => {
      toast.error(`Erro ao registrar: ${error.message}`);
    },
  });

  // Importar operações de NF-e
  const importarDeNFe = useMutation({
    mutationFn: async ({
      notaFiscalId,
      empresaId,
      tipoOperacao,
    }: {
      notaFiscalId: string;
      empresaId: string;
      tipoOperacao: 'venda' | 'compra';
    }) => {
      // Buscar nota fiscal
      const { data: nf, error: nfError } = await supabase
        .from('notas_fiscais')
        .select('*')
        .eq('id', notaFiscalId)
        .single();

      if (nfError) throw nfError;
      if (!nf.data_emissao) throw new Error('NF-e sem data de emissão');

      // Criar operação
      const input: CreateOperacaoInput = {
        empresa_id: empresaId,
        tipo_operacao: tipoOperacao,
        documento_tipo: 'nfe',
        documento_numero: nf.numero ?? undefined,
        documento_chave: nf.chave_acesso ?? undefined,
        nota_fiscal_id: notaFiscalId,
        cnpj_cpf_contraparte: nf.cliente_cnpj ?? undefined,
        nome_contraparte: nf.cliente_nome ?? undefined,
        valor_operacao: Number(nf.valor_produtos),
        valor_desconto: Number(nf.valor_desconto) || 0,
        valor_frete: Number(nf.valor_frete) || 0,
        data_operacao: nf.data_emissao,
      };

      return criarOperacao.mutateAsync(input);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['operacoes_tributaveis'] });
      toast.success('Operação importada da NF-e');
    },
    onError: (error: Error) => {
      toast.error(`Erro ao importar: ${error.message}`);
    },
  });

  // Cancelar operação
  const cancelarOperacao = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('operacoes_tributaveis')
        .update({ status: 'cancelado' })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['operacoes_tributaveis'] });
      toast.success('Operação cancelada');
    },
    onError: (error: Error) => {
      toast.error(`Erro ao cancelar: ${error.message}`);
    },
  });

  // Estatísticas do período
  const useEstatisticasPeriodo = (ano: number, mes: number) => {
    return useQuery({
      queryKey: ['operacoes_estatisticas', empresaId, ano, mes],
      queryFn: async () => {
        const inicioMes = toISOLocal(new Date(ano, mes - 1, 1));
        const fimMes = toISOLocal(new Date(ano, mes, 0));

        let query = supabase
          .from('operacoes_tributaveis')
          .select(
            'tipo_operacao, cbs_valor, ibs_valor, is_valor, cbs_credito, ibs_credito, icms_valor, iss_valor, pis_valor, cofins_valor'
          )
          .gte('data_operacao', inicioMes)
          .lte('data_operacao', fimMes)
          .eq('status', 'processado');

        query = query.eq('empresa_id', exigirEmpresa(empresaId));

        const { data, error } = await query;
        if (error) throw error;

        const stats = {
          totalOperacoes: data?.length || 0,
          debitos: { cbs: 0, ibs: 0, is: 0 },
          creditos: { cbs: 0, ibs: 0 },
          residuais: { icms: 0, iss: 0, pis: 0, cofins: 0 },
        };

        interface OperacaoTributavel {
          tipo_operacao: string;
          cbs_valor: number | null;
          ibs_valor: number | null;
          is_valor: number | null;
          cbs_credito: number | null;
          ibs_credito: number | null;
          icms_valor: number | null;
          iss_valor: number | null;
          pis_valor: number | null;
          cofins_valor: number | null;
        }

        ((data || []) as OperacaoTributavel[]).forEach((op) => {
          if (['venda', 'servico_prestado'].includes(op.tipo_operacao)) {
            stats.debitos.cbs += Number(op.cbs_valor) || 0;
            stats.debitos.ibs += Number(op.ibs_valor) || 0;
            stats.debitos.is += Number(op.is_valor) || 0;
          }
          stats.creditos.cbs += Number(op.cbs_credito) || 0;
          stats.creditos.ibs += Number(op.ibs_credito) || 0;
          stats.residuais.icms += Number(op.icms_valor) || 0;
          stats.residuais.iss += Number(op.iss_valor) || 0;
          stats.residuais.pis += Number(op.pis_valor) || 0;
          stats.residuais.cofins += Number(op.cofins_valor) || 0;
        });

        return stats;
      },
      enabled: !!empresaId && !!ano && !!mes,
    });
  };

  return {
    operacoes: operacoes ?? [],
    isLoading,
    error,
    criarOperacao,
    importarDeNFe,
    cancelarOperacao,
    useEstatisticasPeriodo,
  };
}
