import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/useAuth';
import { decidirRegime } from '@/lib/tributario';
import { VERSAO_MOTOR_TRIBUTARIO, versaoDesatualizada } from '@/lib/tributario/versao';
import type {
  ParametrosSimulacao,
  ResultadoDecisao,
  ResultadoCenario,
  RegimeTributario,
  FaturamentoMes,
  FolhaMes,
} from '@/lib/tributario/types';
import { useDecidirRegimeServer } from './useDecidirRegimeServer';
import {
  QUERY_KEY_SIMULACOES_REGIME,
  persistirSimulacaoRegime,
} from './useHistoricoSimulacoesRegime';
import { normalizarInputs } from '@/lib/tributario/simulacoes-historico';
import {
  diagnosticarParametros,
  type AjusteParametro,
} from '@/lib/tributario/diagnostico-parametros';
import {
  normalizarParametrosSnapshot as normalizarParametros,
  mesclarSnapshotParametros,
  normalizarAjustesAplicados as normalizarAjustes,
  resumirAuditoriaHistorico,
  type ResumoAuditoriaHistorico,
} from '@/lib/tributario/historico-simulacao';
import { toast } from 'sonner';

interface UseSimulacaoOptions {
  empresaId?: string;
  anoReferencia?: number;
  mesReferencia?: number;
}

export interface SimulaoHistoricoItem {
  id: string;
  empresa_id: string;
  ano_referencia: number;
  rbt12: number;
  folha_12m: number;
  fator_r: number | null;
  regime_atual: string | null;
  regime_recomendado: string;
  /** Cenários serializados no momento do salvamento (snapshot imutável). */
  cenarios: ResultadoCenario[];
  alertas: string[];
  justificativa: string;
  economia_anual_estimada: number | null;
  /** Parâmetros de entrada usados na simulação — base da reprodutibilidade. */
  parametros: Partial<ParametrosSimulacao>;
  created_by: string | null;
  audit_log_id: string | null;
  data_simulacao: string;
  /** Versão do motor que gerou o snapshot (null em registros legados). */
  versao_motor: string | null;
  /** Trilha bruta (jsonb) dos ajustes automáticos aplicados às entradas. */
  ajustes_aplicados?: unknown;
}

/** Item de histórico enriquecido com a auditoria de drift do motor. */
export interface SimulacaoHistoricoAuditada extends SimulaoHistoricoItem {
  /** Snapshot gerado por versão anterior do motor. */
  motorDesatualizado: boolean;
  /** Regime obtido ao recalcular o snapshot com o motor corrente. */
  regimeRecalculado: RegimeTributario | null;
  /** True quando o recálculo diverge do regime recomendado salvo. */
  divergente: boolean;
  /** Ajustes automáticos validados e tipados para exibição. */
  ajustesAplicados: AjusteParametro[];
}

const REGIMES_VALIDOS: readonly RegimeTributario[] = [
  'simples_nacional',
  'lucro_presumido',
  'lucro_real',
];

const DEFAULT_PARAMS: ParametrosSimulacao = {
  faturamentoAnual: 1_000_000,
  margemLucro: 15,
  percentualServicos: 30,
  folhaAnual: 200_000,
  comprasComCredito: 300_000,
  despesasOperacionais: 100_000,
};

const reais = (n: number) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

const AVISO_PREMISSAS_PADRAO =
  `Premissas de exemplo, não são dados da empresa: faturamento anual ${reais(DEFAULT_PARAMS.faturamentoAnual)}, ` +
  `margem ${DEFAULT_PARAMS.margemLucro}%, serviços ${DEFAULT_PARAMS.percentualServicos}%, ` +
  `folha ${reais(DEFAULT_PARAMS.folhaAnual ?? 0)}, compras com crédito ${reais(DEFAULT_PARAMS.comprasComCredito ?? 0)}, ` +
  `despesas ${reais(DEFAULT_PARAMS.despesasOperacionais ?? 0)}. O histórico mensal, quando existe, ` +
  'ajusta só o RBT12 e a folha do Simples e a sazonalidade.';

const AVISO_HISTORICO_COM_ERRO =
  'Não foi possível ler o faturamento ou a folha da empresa: a recomendação abaixo pode ignorar o histórico. Não salve nem exporte; recarregue a página.';

const AVISO_HISTORICO_CARREGANDO =
  'Carregando faturamento e folha da empresa: a recomendação abaixo ainda não considera o histórico.';

export function useSimulacaoRegimes(options: UseSimulacaoOptions = {}) {
  const {
    empresaId,
    anoReferencia = new Date().getFullYear(),
    mesReferencia = new Date().getMonth() + 1,
  } = options;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const decidirRegimeServer = useDecidirRegimeServer();

  const [parametros, setParametros] = useState<ParametrosSimulacao>(DEFAULT_PARAMS);
  const [regimeAtual, setRegimeAtual] = useState<RegimeTributario | undefined>();
  const [serverResult, setServerResult] = useState<ResultadoDecisao | null>(null);

  // Histórico de faturamento
  const {
    data: faturamentoMensal = [],
    isError: erroFaturamento,
    isPending: semFaturamento,
  } = useQuery({
    queryKey: ['faturamento-mensal', empresaId],
    queryFn: async () => {
      if (!empresaId) return [];
      const { data, error } = await supabase
        .from('faturamento_mensal')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('ano', { ascending: false })
        .order('mes', { ascending: false })
        .limit(24);
      if (error) throw error;
      return (data || []) as FaturamentoMes[];
    },
    enabled: !!empresaId,
    staleTime: 5 * 60_000,
  });

  // Histórico de folha
  const {
    data: folhaMensal = [],
    isError: erroFolha,
    isPending: semFolha,
  } = useQuery({
    queryKey: ['folha-pagamento', empresaId],
    queryFn: async () => {
      if (!empresaId) return [];
      const { data, error } = await supabase
        .from('folha_pagamento')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('ano', { ascending: false })
        .order('mes', { ascending: false })
        .limit(24);
      if (error) throw error;
      return (data || []) as FolhaMes[];
    },
    enabled: !!empresaId,
    staleTime: 5 * 60_000,
  });

  const erroHistorico = erroFaturamento || erroFolha;
  const carregandoHistorico = !!empresaId && (semFaturamento || semFolha);

  // Histórico de simulações salvas
  const { data: historicoSimulacoes = [] } = useQuery({
    queryKey: ['regimes-simulados', empresaId],
    queryFn: async () => {
      if (!empresaId) return [];
      const { data, error } = await supabase
        .from('regimes_simulados')
        .select('*')
        .eq('empresa_id', empresaId)
        .order('data_simulacao', { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []) as unknown as SimulaoHistoricoItem[];
    },
    enabled: !!empresaId,
    staleTime: 60_000,
  });

  /**
   * Auditoria de drift: recalcula cada snapshot com o motor corrente e marca
   * divergências de recomendação. Erros de recálculo (snapshots corrompidos ou
   * incompletos) degradam para "não auditável" em vez de quebrar a página.
   */
  const historicoAuditado: SimulacaoHistoricoAuditada[] = useMemo(
    () =>
      historicoSimulacoes.map((item) => {
        const parametrosSnapshot = normalizarParametros(item.parametros);
        let regimeRecalculado: RegimeTributario | null = null;
        if (parametrosSnapshot) {
          try {
            const recalculo = decidirRegime(
              { ...DEFAULT_PARAMS, ...parametrosSnapshot },
              {
                anoReferencia: item.ano_referencia,
                mesReferencia,
                regimeAtual: REGIMES_VALIDOS.find((r) => r === item.regime_atual),
              }
            );
            regimeRecalculado = recalculo.recomendado.regime;
          } catch {
            regimeRecalculado = null;
          }
        }
        return {
          ...item,
          motorDesatualizado: versaoDesatualizada(item.versao_motor),
          ajustesAplicados: normalizarAjustes(item.ajustes_aplicados),
          regimeRecalculado,

          divergente: regimeRecalculado !== null && regimeRecalculado !== item.regime_recomendado,
        };
      }),
    [historicoSimulacoes, mesReferencia]
  );

  /** Indicadores agregados de qualidade do histórico auditado. */
  const resumoAuditoria: ResumoAuditoriaHistorico = useMemo(
    () => resumirAuditoriaHistorico(historicoAuditado),
    [historicoAuditado]
  );

  // Mescla parâmetros manuais com histórico real
  const parametrosCompletos: ParametrosSimulacao = useMemo(
    () => ({
      ...parametros,
      faturamentoMensal: faturamentoMensal.length > 0 ? faturamentoMensal : undefined,
      folhaMensal: folhaMensal.length > 0 ? folhaMensal : undefined,
    }),
    [parametros, faturamentoMensal, folhaMensal]
  );

  // Resultado da simulação (computado em memória ou retornado do server)
  const resultado: ResultadoDecisao = useMemo(() => {
    const decisao =
      serverResult ??
      decidirRegime(parametrosCompletos, { anoReferencia, mesReferencia, regimeAtual });
    // Os avisos vão em `alertas` para aparecerem na tela e no PDF exportado.
    const avisos = [
      erroHistorico && AVISO_HISTORICO_COM_ERRO,
      !erroHistorico && carregandoHistorico && AVISO_HISTORICO_CARREGANDO,
      parametros === DEFAULT_PARAMS && AVISO_PREMISSAS_PADRAO,
    ].filter((a): a is string => !!a);
    return avisos.length
      ? { ...decisao, alertas: [...avisos, ...(decisao.alertas ?? [])] }
      : decisao;
  }, [
    parametros,
    parametrosCompletos,
    anoReferencia,
    mesReferencia,
    regimeAtual,
    serverResult,
    erroHistorico,
    carregandoHistorico,
  ]);

  const isRecomendacaoIA = !!resultado.justificativaIA;

  const sincronizarComServer = async () => {
    if (!empresaId) return;
    try {
      const res = await decidirRegimeServer.mutateAsync({
        empresaId,
        anoReferencia,
        mesReferencia,
        regimeAtual,
        parametrosOverride: parametros,
        persist: false,
      });
      setServerResult(res);
    } catch (e) {
      console.error('Erro ao sincronizar com servidor:', e);
    }
  };

  // Salvar simulação no histórico
  const salvarSimulacao = useMutation({
    mutationFn: async () => {
      if (!empresaId) throw new Error('Selecione uma empresa para salvar a simulação.');
      if (erroHistorico || carregandoHistorico)
        throw new Error(
          'O faturamento e a folha da empresa ainda não foram lidos. A simulação não foi salva.'
        );
      // Trilha de auditoria: registra as correções automáticas aplicadas às
      // entradas, de modo que o snapshot seja reproduzível e explicável.
      const ajustesAplicados = diagnosticarParametros(parametros);
      const { error } = await supabase.from('regimes_simulados').insert({
        empresa_id: empresaId,
        ano_referencia: anoReferencia,
        rbt12: resultado.recomendado.rbt12 || parametros.faturamentoAnual,
        folha_12m: parametros.folhaAnual || 0,
        fator_r: resultado.recomendado.fatorR ?? null,
        regime_atual: regimeAtual ?? null,
        regime_recomendado: resultado.recomendado.regime,
        cenarios: resultado.cenarios as unknown as NonNullable<Json>,
        alertas: resultado.alertas as unknown as NonNullable<Json>,
        justificativa: resultado.justificativa,
        economia_anual_estimada: resultado.economiaAnualVsAtual ?? null,
        parametros: parametros as unknown as NonNullable<Json>,
        created_by: user?.id ?? null,
        audit_log_id: resultado.auditLogId ?? null,
        versao_motor: VERSAO_MOTOR_TRIBUTARIO,
        ajustes_aplicados: ajustesAplicados as unknown as NonNullable<Json>,
      });
      if (error) throw error;

      // Histórico detalhado (`simulacoes`): inputs + hash + resultado por regime.
      // Falha aqui não desfaz o snapshot acima; é sinalizada ao usuário.
      try {
        await persistirSimulacaoRegime({
          empresaId,
          userId: user?.id ?? null,
          inputs: normalizarInputs(parametrosCompletos, {
            anoReferencia,
            mesReferencia,
            regimeAtual: regimeAtual ?? null,
          }),
        });
        return { historicoDetalhado: true as const };
      } catch (e) {
        console.error('Erro ao registrar simulação detalhada:', e);
        return { historicoDetalhado: false as const };
      }
    },
    onSuccess: (r) => {
      if (r.historicoDetalhado) toast.success('Simulação salva no histórico');
      else
        toast.warning('Simulação salva, mas não foi registrada no histórico detalhado', {
          description: 'Tente salvar novamente para gravar o histórico de simulações.',
        });
      queryClient.invalidateQueries({ queryKey: ['regimes-simulados', empresaId] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY_SIMULACOES_REGIME] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  /**
   * Restaura uma simulação salva: repõe os parâmetros de entrada e o regime
   * atual do snapshot, permitindo reproduzir e auditar o resultado histórico
   * com o motor corrente (detecta divergências causadas por mudanças de tabela).
   */
  const restaurarSimulacao = (item: SimulaoHistoricoItem) => {
    const parametrosSnapshot = normalizarParametros(item.parametros);
    if (!parametrosSnapshot) {
      toast.error('Snapshot sem parâmetros válidos — não é possível restaurar.');
      return;
    }
    // Reprodutibilidade: campos avançados ausentes no snapshot são removidos do
    // estado corrente, senão vazariam para dentro do cenário histórico.
    setParametros((atual) => mesclarSnapshotParametros(atual, parametrosSnapshot));
    const regimeSnapshot = REGIMES_VALIDOS.find((r) => r === item.regime_atual);
    setRegimeAtual(regimeSnapshot);
    setServerResult(null);
    toast.success('Parâmetros restaurados a partir do histórico');
  };

  return {
    parametros,
    setParametros: useCallback(
      (p: ParametrosSimulacao | ((prev: ParametrosSimulacao) => ParametrosSimulacao)) => {
        setParametros(p);
        setServerResult(null);
      },
      []
    ),
    regimeAtual,
    setRegimeAtual: useCallback((r: RegimeTributario | undefined) => {
      setRegimeAtual(r);
      setServerResult(null);
    }, []),
    resultado,
    faturamentoMensal,
    folhaMensal,
    historicoSimulacoes: historicoAuditado,
    resumoAuditoria,
    versaoMotor: VERSAO_MOTOR_TRIBUTARIO,
    restaurarSimulacao,
    salvarSimulacao,
    sincronizarComServer,
    isSincronizando: decidirRegimeServer.isPending,
    isRecomendacaoIA,
    temHistoricoSuficiente: faturamentoMensal.length >= 12,
  };
}

export default useSimulacaoRegimes;
