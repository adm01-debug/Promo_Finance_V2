/**
 * Executa os gates de segurança/saúde do banco (gate_25..35) pela RPC
 * admin-only `get_db_gate_findings(p_gate)` — as `gate_*` em si só têm EXECUTE
 * para service_role. Um gate que falha não derruba os outros: o erro fica no
 * resultado dele. A contagem de cada execução é guardada no navegador para
 * comparar com a execução anterior.
 */
import { useQuery } from '@tanstack/react-query';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import {
  GATE_IDS,
  compararExecucoes,
  contagemDosResultados,
  gravarHistoricoGates,
  lerHistoricoGates,
  type AchadoGate,
  type ContagemGates,
  type ExecucaoGates,
  type GateId,
  type ResultadoGate,
} from '@/lib/db-gates';
import { mensagemDeErro } from '@/lib/manutencao-banco';

interface LinhaGate {
  gate: string;
  objeto: string;
  detalhe: string | null;
  extra: string | null;
  motivo: string | null;
}

export interface ExecucaoAtual {
  executadoEm: string;
  resultados: ResultadoGate[];
  contagens: ContagemGates;
  anterior: ExecucaoGates | null;
  delta: Partial<Record<GateId, number | null>>;
}

async function executarGate(gate: GateId): Promise<ResultadoGate> {
  const { data, error } = await supabaseDyn.rpc<LinhaGate[]>('get_db_gate_findings', {
    p_gate: gate,
  });
  if (error) return { gate, achados: [], erro: mensagemDeErro(error) };
  const achados: AchadoGate[] = (data ?? []).map((l) => ({ ...l, gate }));
  return { gate, achados, erro: null };
}

export function useDbGates(habilitado: boolean) {
  return useQuery<ExecucaoAtual>({
    queryKey: ['db-gates'],
    queryFn: async () => {
      const resultados = await Promise.all(GATE_IDS.map(executarGate));
      const executadoEm = new Date().toISOString();
      const contagens = contagemDosResultados(resultados);
      const anterior =
        typeof window === 'undefined' ? null : lerHistoricoGates(window.localStorage);
      // Só substitui o histórico quando todos os gates rodaram: uma execução
      // parcial viraria "anterior" com buracos e esconderia regressões.
      if (typeof window !== 'undefined' && resultados.every((r) => r.erro === null)) {
        gravarHistoricoGates(window.localStorage, { executadoEm, contagens });
      }
      return {
        executadoEm,
        resultados,
        contagens,
        anterior,
        delta: compararExecucoes(anterior, contagens),
      };
    },
    enabled: habilitado,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
}
