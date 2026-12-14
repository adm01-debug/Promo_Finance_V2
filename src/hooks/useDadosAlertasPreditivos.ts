import { useQuery } from '@tanstack/react-query';
import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { statusEmAberto } from '@/lib/financeiro/status-titulo';

// A "Matriz de Riscos Preditivos" da página /inteligencia recebia
// `saldoAtual={100000}`, `receitasPrevistas={[]}` e `despesasPrevistas={[]}`
// escritos no JSX: a IA analisava um caixa fictício e nenhum alerta tinha
// relação com a empresa aberta. Este módulo busca os três números reais e a
// inadimplência da própria empresa, no mesmo escopo de useFluxoCaixaKPIs.

export interface TituloPrevisto {
  valor: number;
  dataVencimento: Date;
  entidade: string;
}

export interface DadosAlertasPreditivos {
  saldoAtual: number;
  receitasPrevistas: TituloPrevisto[];
  despesasPrevistas: TituloPrevisto[];
  historicoInadimplencia: Array<{ clienteId: string; diasAtraso: number }>;
}

export interface TituloNormalizado {
  entidade: string;
  valor: number;
  dataVencimento: string | null;
  clienteId?: string;
}

export const JANELA_PREVISAO_DIAS = 90;

const SEM_ENTIDADE = 'Não informado';

function dentroDaJanela(dataVencimento: string | null, hoje: Date, limite: Date): boolean {
  if (!dataVencimento) return false;
  const venc = parseISO(dataVencimento.slice(0, 10));
  return venc >= hoje && venc <= limite;
}

export function montarDadosAlertasPreditivos(params: {
  hoje: Date;
  saldoContas: number;
  receber: TituloNormalizado[];
  pagar: TituloNormalizado[];
  janelaDias?: number;
}): DadosAlertasPreditivos {
  const { hoje, saldoContas, receber, pagar, janelaDias = JANELA_PREVISAO_DIAS } = params;
  const inicio = startOfDay(hoje);
  const limite = addDays(inicio, janelaDias);

  const paraPrevisto = (t: TituloNormalizado): TituloPrevisto => ({
    valor: t.valor,
    dataVencimento: parseISO(t.dataVencimento!.slice(0, 10)),
    entidade: t.entidade,
  });

  const receitasPrevistas = receber
    .filter((t) => dentroDaJanela(t.dataVencimento, inicio, limite))
    .map(paraPrevisto);
  const despesasPrevistas = pagar
    .filter((t) => dentroDaJanela(t.dataVencimento, inicio, limite))
    .map(paraPrevisto);

  // Inadimplência já materializada: título em aberto com vencimento no passado.
  const historicoInadimplencia = receber
    .filter((t) => {
      if (!t.dataVencimento) return false;
      return parseISO(t.dataVencimento.slice(0, 10)) < inicio;
    })
    .map((t) => ({
      clienteId: t.clienteId ?? t.entidade,
      diasAtraso: differenceInCalendarDays(inicio, parseISO(t.dataVencimento!.slice(0, 10))),
    }));

  return { saldoAtual: saldoContas, receitasPrevistas, despesasPrevistas, historicoInadimplencia };
}

export function useDadosAlertasPreditivos() {
  const { currentEmpresaId } = useAuth();

  return useQuery({
    queryKey: ['alertas-preditivos-dados', currentEmpresaId],
    enabled: !!currentEmpresaId,
    // O número precisa aparecer rápido; a análise de IA é o passo caro e vem
    // depois. Revalida em 5 min para o painel não envelhecer a sessão inteira.
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<DadosAlertasPreditivos> => {
      const empresaId = exigirEmpresa(currentEmpresaId);
      const hoje = startOfDay(new Date());
      const hojeStr = format(hoje, 'yyyy-MM-dd');
      const limiteStr = format(addDays(hoje, JANELA_PREVISAO_DIAS), 'yyyy-MM-dd');

      const { data: contas, error: errorContas } = await supabase
        .from('contas_bancarias')
        .select('saldo_atual')
        .eq('ativo', true)
        .eq('empresa_id', empresaId);
      if (errorContas) throw errorContas;

      // Um único recorte por tabela cobre as três necessidades: previsão da
      // janela e atraso acumulado (vencimento até o limite, sem piso).
      const { data: receber, error: errorReceber } = await supabase
        .from('contas_receber')
        .select('valor, valor_recebido, data_vencimento, cliente_id, cliente_nome')
        .in('status', statusEmAberto('contas_receber'))
        .eq('empresa_id', empresaId)
        .lte('data_vencimento', limiteStr);
      if (errorReceber) throw errorReceber;

      const { data: pagar, error: errorPagar } = await supabase
        .from('contas_pagar')
        .select('valor, valor_pago, data_vencimento, fornecedor_nome')
        .in('status', statusEmAberto('contas_pagar'))
        .eq('empresa_id', empresaId)
        .gte('data_vencimento', hojeStr)
        .lte('data_vencimento', limiteStr);
      if (errorPagar) throw errorPagar;

      const saldoContas = (contas || []).reduce((sum, c) => sum + (c.saldo_atual || 0), 0);

      return montarDadosAlertasPreditivos({
        hoje,
        saldoContas,
        receber: (receber || []).map((c) => ({
          entidade: c.cliente_nome || SEM_ENTIDADE,
          clienteId: c.cliente_id || undefined,
          valor: c.valor - (c.valor_recebido || 0),
          dataVencimento: c.data_vencimento,
        })),
        pagar: (pagar || []).map((c) => ({
          entidade: c.fornecedor_nome || SEM_ENTIDADE,
          valor: c.valor - (c.valor_pago || 0),
          dataVencimento: c.data_vencimento,
        })),
      });
    },
  });
}
