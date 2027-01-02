// Cruza NF-e emitidas/recebidas vs cálculos tributários

import { useState, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { ALIQUOTAS_TRANSICAO } from '@/types/reforma-tributaria';
import { conciliarTributosDaNota } from '@/lib/reforma-tributaria/conciliacao-nota';
import {
  calcularDivergenciasConciliacao,
  type ApuracaoParaConciliacao,
  type CreditoParaConciliacao,
  type OperacaoParaConciliacao,
} from '@/lib/conciliacao-tributaria';
import { parseDateOnly } from '@/lib/formatters';
import { lerMarcacoes } from '@/lib/tributario/marcacoes';

export interface DiferencaConciliacao {
  id: string;
  tipo: 'nfe' | 'apuracao' | 'credito';
  documento: string;
  competencia: string;
  descricao: string;
  valorEsperado: number;
  valorEncontrado: number;
  diferenca: number;
  percentualDiferenca: number;
  status: 'divergente' | 'conciliado' | 'justificado';
  justificativa?: string;
  gravidade: 'baixa' | 'media' | 'alta' | 'critica';
  dataIdentificacao: Date;
}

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

  // FIS-25: `notas_fiscais` nao guarda CBS/IBS. A fonte real do tributo
  // destacado por operacao e `operacoes_tributaveis` (`cbs_valor`/`ibs_valor`
  // sobre `base_calculo`), que cruza com a apuracao e os creditos do periodo.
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
      const novasDivergencias: DiferencaConciliacao[] = [];
      const { ano, mes } = config;
      const competenciaStr = `${ano}-${String(mes).padStart(2, '0')}`;

      // Obter alíquotas do ano
      const aliquotas = ALIQUOTAS_TRANSICAO.find((a) => a.ano === ano) || ALIQUOTAS_TRANSICAO[0];

      // Filtrar NFs do período
      const nfsDoPerido =
        notasFiscais?.filter((nf) => {
          const dataNf = parseDateOnly(nf.data_emissao ?? '');
          return dataNf.getFullYear() === ano && dataNf.getMonth() + 1 === mes;
        }) || [];

      nfsDoPerido.forEach((nf) => {
        // Compara o IBS/CBS que a nota destacou (v_cbs + v_ibs) com o esperado
        // para o ano — comparar valor_icms com CBS+IBS acusava divergencia em
        // toda nota e escondia os erros reais.
        const divergencia = conciliarTributosDaNota(nf, aliquotas);
        if (divergencia) {
          novasDivergencias.push({
            id: `nfe-tributos-${nf.id}`,
            tipo: 'nfe',
            documento: nf.numero ?? '',
            competencia: competenciaStr,
            descricao: `Tributos divergentes na NF-e ${nf.numero}`,
            valorEsperado: divergencia.esperado,
            valorEncontrado: divergencia.encontrado,
            diferenca: divergencia.diferenca,
            percentualDiferenca:
              divergencia.esperado > 0 ? (divergencia.diferenca / divergencia.esperado) * 100 : 0,
            status: 'divergente',
            gravidade: divergencia.gravidade,
            dataIdentificacao: new Date(),
          });
        }
      });

      // Operacao x apuracao x credito: `competencia` de `operacoes_tributaveis`
      // e `date` (volta como `AAAA-MM-01`), entao normaliza para `AAAA-MM`
      // antes de comparar com a competencia escolhida na tela.
      const operacoesNormalizadas = (operacoes ?? []).map((op) => ({
        ...op,
        competencia: String(op.competencia ?? '').slice(0, 7),
      })) as unknown as OperacaoParaConciliacao[];
      const apuracaoPeriodo = apuracoes?.find((a) => a.competencia === competenciaStr);
      novasDivergencias.push(
        ...calcularDivergenciasConciliacao({
          competencia: competenciaStr,
          aliquotas,
          operacoes: operacoesNormalizadas,
          apuracao: (apuracaoPeriodo as unknown as ApuracaoParaConciliacao | undefined) ?? null,
          creditos: (creditos ?? []) as unknown as CreditoParaConciliacao[],
        })
      );

      if (empresaValida) {
        try {
          const marcas = await lerMarcacoes([empresaId!]);
          for (const d of novasDivergencias) {
            const marca = marcas.get(d.id);
            if (marca) {
              d.status = 'justificado';
              d.justificativa = marca.dados.justificativa;
            }
          }
        } catch {
          toast.error('Não foi possível ler as justificativas já gravadas');
        }
      }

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
  /**
   * As divergencias deste hook sao calculadas em memoria (`id` no formato
   * `nfe-tributos-<uuid>`), nao sao linhas de `divergencias_conciliacao`.
   * A justificativa precisa sobreviver ao recarregamento, entao vai para
   * a trilha (`audit_logs`, pela RPC `registrar_auditoria_config`: o INSERT
   * direto em `auditoria_tributaria` e recusado pelo banco); o estado local so
   * muda depois de gravar.
   */
  const justificarDivergencia = async (id: string, justificativa: string) => {
    const alvo = divergencias.find((d) => d.id === id);
    const texto = justificativa.trim();
    if (!texto) {
      toast.error('Informe a justificativa');
      return false;
    }
    // A trilha é por empresa: com "todas", não há onde registrar.
    if (!empresaValida) {
      toast.error('Selecione uma empresa para registrar a justificativa');
      return false;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase.rpc('registrar_auditoria_config', {
      _tipo_acao: 'divergencia_tributaria_justificada',
      _empresa_id: empresaId!,
      _detalhes: {
        entidade_tipo: 'conciliacao_tributaria_divergencia',
        user_email: user?.email ?? null,
        anterior: alvo ? { status: alvo.status, justificativa: alvo.justificativa ?? null } : null,
        novo: {
          divergencia_id: id,
          competencia: alvo?.competencia ?? competencia ?? null,
          documento: alvo?.documento ?? null,
          status: 'justificado',
          justificativa: texto,
        },
      },
    });

    if (error) {
      toast.error('Não foi possível gravar a justificativa: ' + error.message);
      return false;
    }

    setDivergencias((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, status: 'justificado' as const, justificativa: texto } : d
      )
    );
    toast.success('Divergência justificada');
    return true;
  };

  // Resumo
  const resumo = useMemo((): ResumoConciliacao => {
    const totalNFs = notasFiscais?.length || 0;
    const totalDebitos = notasFiscais?.reduce((acc, nf) => acc + (nf.valor_icms || 0), 0) || 0;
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
  }, [notasFiscais, creditos, divergencias]);

  return {
    notasFiscais,
    apuracoes,
    operacoes,
    creditos,
    divergencias,
    resumo,
    isAnalisando,
    executarConciliacao,
    justificarDivergencia,
  };
}

export default useConciliacaoTributaria;
