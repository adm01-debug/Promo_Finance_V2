import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { VERSAO_MOTOR_TRIBUTARIO } from '@/lib/tributario/versao';
import {
  STATUS_SIMULACAO,
  TIPO_SIMULACAO_REGIMES,
  calcularHashInputs,
  executarSimulacaoRegimes,
  intervaloPagina,
  lerSimulacao,
  montarLinhaSimulacao,
  type InputsSimulacao,
  type SimulacaoHistorico,
} from '@/lib/tributario/simulacoes-historico';

export const QUERY_KEY_SIMULACOES_REGIME = 'simulacoes-regime';

export interface ResultadoPersistenciaSimulacao {
  id: string;
  /** false quando já existia execução idêntica (mesmos inputs e mesma versão do motor). */
  criada: boolean;
  /** Regime recomendado pela execução gravada (para avisar mudança na reexecução). */
  regimeRecomendado: SimulacaoHistorico['regimeRecomendado'];
}

/**
 * Executa o motor sobre os inputs e grava uma linha em `simulacoes`.
 * Reexecução idêntica (mesmo `hash_inputs` + `versao_motor` na empresa, não
 * excluída) NÃO cria nova linha: devolve a existente com `criada = false`.
 */
export async function persistirSimulacaoRegime(args: {
  empresaId: string;
  userId: string | null;
  inputs: InputsSimulacao;
}): Promise<ResultadoPersistenciaSimulacao> {
  const { empresaId, userId, inputs } = args;
  const hash = calcularHashInputs(inputs);

  const { data: existente, error: erroBusca } = await supabase
    .from('simulacoes')
    .select('*')
    .eq('empresa_id', empresaId)
    .eq('tipo', TIPO_SIMULACAO_REGIMES)
    .eq('hash_inputs', hash)
    .eq('versao_motor', VERSAO_MOTOR_TRIBUTARIO)
    .neq('status', STATUS_SIMULACAO.excluida)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (erroBusca) throw erroBusca;
  if (existente) {
    return {
      id: existente.id,
      criada: false,
      regimeRecomendado: lerSimulacao(existente).regimeRecomendado,
    };
  }

  const linha = montarLinhaSimulacao(inputs, executarSimulacaoRegimes(inputs), {
    empresaId,
    userId,
  });
  const { data, error } = await supabase.from('simulacoes').insert(linha).select('*').single();
  if (error) throw error;
  return { id: data.id, criada: true, regimeRecomendado: lerSimulacao(data).regimeRecomendado };
}

export interface PaginaSimulacoes {
  itens: SimulacaoHistorico[];
  total: number;
}

/** Lista paginada (no servidor) das simulações não excluídas da empresa, mais recentes primeiro. */
export function useHistoricoSimulacoesRegime(pagina: number, tamanho: number) {
  const { currentEmpresaId } = useAuth();
  return useQuery<PaginaSimulacoes>({
    queryKey: [QUERY_KEY_SIMULACOES_REGIME, currentEmpresaId, pagina, tamanho],
    enabled: !!currentEmpresaId,
    staleTime: 30_000,
    queryFn: async () => {
      const { from, to } = intervaloPagina(pagina, tamanho);
      const { data, error, count } = await supabase
        .from('simulacoes')
        .select('*', { count: 'exact' })
        .eq('empresa_id', currentEmpresaId as string)
        .eq('tipo', TIPO_SIMULACAO_REGIMES)
        .neq('status', STATUS_SIMULACAO.excluida)
        .order('created_at', { ascending: false })
        .range(from, to);
      if (error) throw error;
      return { itens: (data ?? []).map(lerSimulacao), total: count ?? 0 };
    },
  });
}

/** Reexecuta a simulação com os mesmos inputs usando o motor corrente. */
export function useReexecutarSimulacaoRegime() {
  const { user, currentEmpresaId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<
    ResultadoPersistenciaSimulacao & { mudouRecomendacao: boolean },
    Error,
    SimulacaoHistorico
  >({
    mutationFn: async (simulacao) => {
      if (!currentEmpresaId) throw new Error('Selecione uma empresa para reexecutar.');
      if (!simulacao.inputs) {
        throw new Error('Esta simulação não tem inputs válidos e não pode ser reexecutada.');
      }
      const r = await persistirSimulacaoRegime({
        empresaId: currentEmpresaId,
        userId: user?.id ?? null,
        inputs: simulacao.inputs,
      });
      return { ...r, mudouRecomendacao: r.regimeRecomendado !== simulacao.regimeRecomendado };
    },
    onSuccess: (r) => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY_SIMULACOES_REGIME] });
      if (!r.criada) {
        toast.info('Resultado idêntico já registrado', {
          description: 'Mesmos inputs e mesma versão do motor: nenhuma nova linha foi criada.',
        });
      } else if (r.mudouRecomendacao) {
        toast.warning('Reexecução gerou nova simulação com outro regime recomendado');
      } else {
        toast.success('Simulação reexecutada e registrada no histórico');
      }
    },
    onError: (e) => toast.error(`Falha ao reexecutar: ${e.message}`),
  });
}

/** Exclusão lógica: marca `status = 'excluida'` (a linha permanece para auditoria). */
export function useExcluirSimulacaoRegime() {
  const { currentEmpresaId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      if (!currentEmpresaId) throw new Error('Selecione uma empresa.');
      const { error } = await supabase
        .from('simulacoes')
        .update({ status: STATUS_SIMULACAO.excluida })
        .eq('id', id)
        .eq('empresa_id', currentEmpresaId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Simulação excluída do histórico');
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY_SIMULACOES_REGIME] });
    },
    onError: (e) => toast.error(`Falha ao excluir: ${e.message}`),
  });
}
