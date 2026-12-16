// Cruza NF-e emitidas/recebidas vs cálculos tributários

import { useState, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { ALIQUOTAS_TRANSICAO } from '@/types/reforma-tributaria';
import {
  calcularDivergenciasConciliacao,
  type ApuracaoParaConciliacao,
  type CreditoParaConciliacao,
  type DiferencaConciliacao,
  type OperacaoParaConciliacao,
} from '@/lib/conciliacao-tributaria';

export type { DiferencaConciliacao };

export interface ResumoConciliacao {
  totalNFesEmitidas: number;
  totalNFesRecebidas: number;
  totalCreditos: number;
  totalDebitos: number;
  divergenciasEncontradas: number;
  valorTotalDivergencias: number;
  percentualAcuracia: number;
}

export function useConciliacaoTributaria(empresaId?: string, competencia?: string) {
  const [isAnalisando, setIsAnalisando] = useState(false);
  const [divergencias, setDivergencias] = useState<DiferencaConciliacao[]>([]);
  const empresaValida = Boolean(empresaId && !['todas', 'all', 'default'].includes(empresaId));

  // Buscar notas fiscais
  const { data: notasFiscais } = useQuery({
    queryKey: ['notas-fiscais-conciliacao', empresaId, competencia],
    enabled: empresaValida,
    queryFn: async () => {
      if (!empresaValida) return [];
      let query = supabase
        .from('notas_fiscais')
        .select('*')
        .order('data_emissao', { ascending: false });

      query = query.eq('empresa_id', empresaId!);

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  // Buscar apurações
  const { data: apuracoes } = useQuery({
    queryKey: ['apuracoes-conciliacao', empresaId, competencia],
    enabled: empresaValida,
    queryFn: async () => {
      if (!empresaValida) return [];
      let query = supabase
        .from('apuracoes_tributarias')
        .select('*')
        .order('competencia', { ascending: false });

      query = query.eq('empresa_id', empresaId!);

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  // Buscar operações tributáveis (única fonte com CBS/IBS gravado)
  const { data: operacoes } = useQuery({
    queryKey: ['operacoes-conciliacao', empresaId, competencia],
    enabled: empresaValida,
    queryFn: async () => {
      if (!empresaValida) return [];
      const { data, error } = await supabase
        .from('operacoes_tributaveis')
        .select('*')
        .eq('empresa_id', empresaId!)
        .order('data_operacao', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Buscar créditos
  const { data: creditos } = useQuery({
    queryKey: ['creditos-conciliacao', empresaId, competencia],
    enabled: empresaValida,
    queryFn: async () => {
      if (!empresaValida) return [];
      let query = supabase
        .from('creditos_tributarios')
        .select('*')
        .order('data_origem', { ascending: false });

      query = query.eq('empresa_id', empresaId!);

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  // Executar análise de conciliação
  const executarConciliacao = useMutation({
    mutationFn: async (config: { ano: number; mes: number }) => {
      if (!empresaValida)
        throw new Error('Selecione uma empresa válida antes de executar a conciliação');
      setIsAnalisando(true);
      const { ano, mes } = config;
      const competenciaStr = `${ano}-${String(mes).padStart(2, '0')}`;

      // Obter alíquotas do ano
      const aliquotas = ALIQUOTAS_TRANSICAO.find((a) => a.ano === ano) || ALIQUOTAS_TRANSICAO[0];

      // FIS-25: `notas_fiscais` não guarda CBS/IBS (só `valor_icms`, de outro
      // regime). A fonte real do tributo destacado é `operacoes_tributaveis`,
      // então a conta vive em `@/lib/conciliacao-tributaria`.
      const apuracaoPeriodo = apuracoes?.find((a) => a.competencia === competenciaStr);
      const novasDivergencias = calcularDivergenciasConciliacao({
        competencia: competenciaStr,
        aliquotas,
        operacoes: (operacoes ?? []) as unknown as OperacaoParaConciliacao[],
        apuracao: (apuracaoPeriodo as unknown as ApuracaoParaConciliacao | undefined) ?? null,
        creditos: (creditos ?? []) as unknown as CreditoParaConciliacao[],
      });

      setDivergencias(novasDivergencias);
      return novasDivergencias;
    },
    onSuccess: (result) => {
      toast.success(`Conciliação concluída: ${result.length} divergências encontradas`);
      setIsAnalisando(false);
    },
    onError: (error: Error) => {
      toast.error('Erro na conciliação: ' + error.message);
      setIsAnalisando(false);
    },
  });

  // Justificar divergência
  const justificarDivergencia = (id: string, justificativa: string) => {
    setDivergencias((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: 'justificado' as const, justificativa } : d))
    );
    toast.success('Divergência justificada');
  };

  // Resumo
  const resumo = useMemo((): ResumoConciliacao => {
    const totalNFs = notasFiscais?.length || 0;
    const totalDebitos =
      operacoes?.reduce((acc, op) => acc + (op.cbs_valor || 0) + (op.ibs_valor || 0), 0) || 0;
    const totalCreditos = creditos?.reduce((acc, c) => acc + (c.valor_credito || 0), 0) || 0;

    return {
      totalNFesEmitidas: totalNFs,
      totalNFesRecebidas: 0,
      totalCreditos,
      totalDebitos,
      divergenciasEncontradas: divergencias.length,
      valorTotalDivergencias: divergencias.reduce((acc, d) => acc + Math.abs(d.diferenca), 0),
      percentualAcuracia: Math.max(0, 100 - divergencias.length * 5),
    };
  }, [notasFiscais, operacoes, creditos, divergencias]);

  return {
    notasFiscais,
    apuracoes,
    creditos,
    divergencias,
    resumo,
    isAnalisando,
    executarConciliacao,
    justificarDivergencia,
  };
}

export default useConciliacaoTributaria;
