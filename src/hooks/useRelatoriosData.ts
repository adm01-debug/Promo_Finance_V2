import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { startOfMonth, endOfMonth, subMonths, format } from 'date-fns';
import { idsDoEscopo, type EscopoEmpresas } from '@/lib/escopoEmpresa';
import { valorPostgrest } from '@/lib/postgrest-filtros';

export interface ComparativoPeriodo {
  mes: string;
  atual: number;
  anterior: number;
}

export interface FluxoMensal {
  mes: string;
  receitas: number;
  despesas: number;
  saldo: number;
}

export interface DespesaCategoria {
  nome: string;
  valor: number;
  percentual: number;
}

export interface ReceitaCliente {
  cliente: string;
  valor: number;
  percentual: number;
}

export interface InadimplenciaMes {
  mes: string;
  taxa: number;
  valor: number;
}

export function useComparativoPeriodos(meses: number = 6, empresaId?: EscopoEmpresas) {
  const ids = idsDoEscopo(empresaId);
  return useQuery({
    queryKey: ['comparativo-periodos', meses, ids],
    // E-051: sem empresa no escopo, nenhuma requisição.
    enabled: ids.length > 0,
    queryFn: async ({ queryKey }): Promise<ComparativoPeriodo[]> => {
      const [_, mesesParam] = queryKey as [string, number, string[]];
      const hoje = new Date();
      const resultados: ComparativoPeriodo[] = [];

      for (let i = mesesParam - 1; i >= 0; i--) {
        const mesAtual = subMonths(hoje, i);
        const mesAnterior = subMonths(mesAtual, 12); // Mesmo mês do ano anterior

        const inicioAtual = startOfMonth(mesAtual);
        const fimAtual = endOfMonth(mesAtual);
        const inicioAnterior = startOfMonth(mesAnterior);
        const fimAnterior = endOfMonth(mesAnterior);

        let queryAtual = supabase
          .from('contas_receber')
          .select('valor_recebido')
          .gte('data_recebimento', inicioAtual.toISOString())
          .lte('data_recebimento', fimAtual.toISOString())
          .eq('status', 'pago');

        let queryAnterior = supabase
          .from('contas_receber')
          .select('valor_recebido')
          .gte('data_recebimento', inicioAnterior.toISOString())
          .lte('data_recebimento', fimAnterior.toISOString())
          .eq('status', 'pago');

        queryAtual = queryAtual.in('empresa_id', ids);
        queryAnterior = queryAnterior.in('empresa_id', ids);

        const [receitasAtuais, receitasAnteriores] = await Promise.all([queryAtual, queryAnterior]);

        resultados.push({
          mes: format(mesAtual, 'MMM'),
          atual: receitasAtuais.data?.reduce((sum, c) => sum + (c.valor_recebido || 0), 0) || 0,
          anterior:
            receitasAnteriores.data?.reduce((sum, c) => sum + (c.valor_recebido || 0), 0) || 0,
        });
      }

      return resultados;
    },
  });
}

export function useFluxoMensal(meses: number = 6, empresaId?: EscopoEmpresas) {
  const ids = idsDoEscopo(empresaId);
  return useQuery({
    queryKey: ['fluxo-mensal', meses, ids],
    // E-051: sem empresa no escopo, nenhuma requisição.
    enabled: ids.length > 0,
    queryFn: async ({ queryKey }): Promise<FluxoMensal[]> => {
      const [_, mesesParam] = queryKey as [string, number, string[]];
      const hoje = new Date();
      const resultados: FluxoMensal[] = [];

      for (let i = mesesParam - 1; i >= 0; i--) {
        const data = subMonths(hoje, i);
        const inicio = startOfMonth(data);
        const fim = endOfMonth(data);
        const mesNome = format(data, 'MMM');

        let queryReceitas = supabase
          .from('contas_receber')
          .select('valor_recebido')
          .gte('data_recebimento', inicio.toISOString())
          .lte('data_recebimento', fim.toISOString())
          .eq('status', 'pago');

        let queryDespesas = supabase
          .from('contas_pagar')
          .select('valor_pago')
          .gte('data_pagamento', inicio.toISOString())
          .lte('data_pagamento', fim.toISOString())
          .eq('status', 'pago');

        queryReceitas = queryReceitas.in('empresa_id', ids);
        queryDespesas = queryDespesas.in('empresa_id', ids);

        const [receitas, despesas] = await Promise.all([queryReceitas, queryDespesas]);

        const totalReceitas =
          receitas.data?.reduce((sum, c) => sum + (c.valor_recebido || 0), 0) || 0;
        const totalDespesas = despesas.data?.reduce((sum, c) => sum + (c.valor_pago || 0), 0) || 0;

        resultados.push({
          mes: mesNome,
          receitas: totalReceitas,
          despesas: totalDespesas,
          saldo: totalReceitas - totalDespesas,
        });
      }

      return resultados;
    },
  });
}

export function useDespesasPorCategoria(empresaId?: EscopoEmpresas) {
  const ids = idsDoEscopo(empresaId);
  return useQuery({
    queryKey: ['despesas-por-categoria', ids],
    // E-051: sem empresa no escopo, nenhuma requisição.
    enabled: ids.length > 0,
    queryFn: async (): Promise<DespesaCategoria[]> => {
      let query = supabase
        .from('contas_pagar')
        .select('valor_pago, centros_custo(nome)')
        .eq('status', 'pago')
        .not('centro_custo_id', 'is', null);

      query = query.in('empresa_id', ids);

      const { data, error } = await query;
      if (error) throw error;

      // Aggregate by category
      const categorias: Record<string, number> = {};
      type LinhaContaPagar = {
        centros_custo?: { nome?: string | null } | null;
        valor_pago?: number | null;
      };
      ((data || []) as LinhaContaPagar[]).forEach((c) => {
        const centroCusto = c.centros_custo;
        const nome = centroCusto?.nome || 'Outros';
        categorias[nome] = (categorias[nome] || 0) + (c.valor_pago || 0);
      });

      const total = Object.values(categorias).reduce((sum, v) => sum + v, 0);

      return Object.entries(categorias)
        .map(([nome, valor]) => ({
          nome,
          valor,
          percentual: total > 0 ? (valor / total) * 100 : 0,
        }))
        .sort((a, b) => b.valor - a.valor);
    },
  });
}

export function useReceitasPorCliente(limit: number = 6, empresaId?: EscopoEmpresas) {
  const ids = idsDoEscopo(empresaId);
  return useQuery({
    queryKey: ['receitas-por-cliente', limit, ids],
    // E-051: sem empresa no escopo, nenhuma requisição.
    enabled: ids.length > 0,
    queryFn: async ({ queryKey }): Promise<ReceitaCliente[]> => {
      const [_, limitParam] = queryKey as [string, number, string[]];
      let query = supabase
        .from('contas_receber')
        .select('cliente_nome, valor_recebido')
        .eq('status', 'pago');

      query = query.in('empresa_id', ids);

      const { data, error } = await query;
      if (error) throw error;

      // Aggregate by client
      const clientes: Record<string, number> = {};
      (data || []).forEach((c) => {
        const nome = c.cliente_nome ?? 'Sem nome';
        clientes[nome] = (clientes[nome] || 0) + (c.valor_recebido || 0);
      });

      const total = Object.values(clientes).reduce((sum, v) => sum + v, 0);

      const sorted = Object.entries(clientes)
        .map(([cliente, valor]) => ({
          cliente,
          valor,
          percentual: total > 0 ? (valor / total) * 100 : 0,
        }))
        .sort((a, b) => b.valor - a.valor);

      // Take top N and group rest as "Outros"
      if (sorted.length <= limitParam) return sorted;

      const topClientes = sorted.slice(0, limitParam - 1);
      const outros = sorted
        .slice(limitParam - 1)
        .reduce((acc, c) => ({ cliente: 'Outros', valor: acc.valor + c.valor, percentual: 0 }), {
          cliente: 'Outros',
          valor: 0,
          percentual: 0,
        });
      outros.percentual = total > 0 ? (outros.valor / total) * 100 : 0;

      return [...topClientes, outros];
    },
  });
}

export function useInadimplenciaPorMes(meses: number = 6, empresaId?: EscopoEmpresas) {
  const ids = idsDoEscopo(empresaId);
  return useQuery({
    queryKey: ['inadimplencia-por-mes', meses, ids],
    // E-051: sem empresa no escopo, nenhuma requisição.
    enabled: ids.length > 0,
    queryFn: async ({ queryKey }): Promise<InadimplenciaMes[]> => {
      const [_, mesesParam] = queryKey as [string, number, string[]];
      const hoje = new Date();
      const resultados: InadimplenciaMes[] = [];

      for (let i = mesesParam - 1; i >= 0; i--) {
        const data = subMonths(hoje, i);
        const inicio = startOfMonth(data);
        const fim = endOfMonth(data);
        const mesNome = format(data, 'MMM');

        let queryTotal = supabase
          .from('contas_receber')
          .select('valor')
          .gte('data_vencimento', inicio.toISOString())
          .lte('data_vencimento', fim.toISOString());

        let queryVencidos = supabase
          .from('contas_receber')
          .select('valor')
          .gte('data_vencimento', inicio.toISOString())
          .lte('data_vencimento', fim.toISOString())
          .eq('status', 'vencido');

        queryTotal = queryTotal.in('empresa_id', ids);
        queryVencidos = queryVencidos.in('empresa_id', ids);

        const [total, vencidos] = await Promise.all([queryTotal, queryVencidos]);

        const totalValor = total.data?.reduce((sum, c) => sum + c.valor, 0) || 0;
        const valorVencido = vencidos.data?.reduce((sum, c) => sum + c.valor, 0) || 0;
        const taxa = totalValor > 0 ? (valorVencido / totalValor) * 100 : 0;

        resultados.push({
          mes: mesNome,
          taxa,
          valor: valorVencido,
        });
      }

      return resultados;
    },
  });
}

export function useRelatorioKPIs(
  periodoInicio: string,
  periodoFim: string,
  empresaId?: EscopoEmpresas
) {
  const ids = idsDoEscopo(empresaId);
  return useQuery({
    queryKey: ['relatorio-kpis', periodoInicio, periodoFim, ids],
    queryFn: async ({ queryKey }) => {
      const [_, periodoInicioParam, periodoFimParam] = queryKey as [
        string,
        string,
        string,
        string[],
      ];

      let queryReceitas = supabase
        .from('contas_receber')
        .select('valor_recebido')
        .gte('data_recebimento', periodoInicioParam)
        .lte('data_recebimento', periodoFimParam)
        .eq('status', 'pago');

      let queryDespesas = supabase
        .from('contas_pagar')
        .select('valor_pago')
        .gte('data_pagamento', periodoInicioParam)
        .lte('data_pagamento', periodoFimParam)
        .eq('status', 'pago');

      queryReceitas = queryReceitas.in('empresa_id', ids);
      queryDespesas = queryDespesas.in('empresa_id', ids);

      const [receitas, despesas] = await Promise.all([queryReceitas, queryDespesas]);

      const totalReceitas =
        receitas.data?.reduce((sum, c) => sum + (c.valor_recebido || 0), 0) || 0;
      const totalDespesas = despesas.data?.reduce((sum, c) => sum + (c.valor_pago || 0), 0) || 0;

      return {
        totalReceitas,
        totalDespesas,
        saldoPeriodo: totalReceitas - totalDespesas,
      };
    },
    enabled: ids.length > 0 && !!periodoInicio && !!periodoFim,
  });
}

export interface ResumoSemanal {
  id: string;
  empresa_id: string;
  semana_inicio: string;
  semana_fim: string;
  resumo_md: string;
  kpis: Json | null;
  enviado_em: string | null;
  created_at: string;
}

export function useResumosSemanais() {
  return useQuery({
    queryKey: ['resumos-semanais'],
    queryFn: async (): Promise<ResumoSemanal[]> => {
      const { data, error } = await supabase
        .from('resumos_executivos_semanais')
        .select('*')
        .order('semana_inicio', { ascending: false });

      if (error) throw error;
      return (data || []).map((r) => ({
        ...r,
        empresa_id: r.empresa_id ?? '',
        created_at: r.created_at ?? '',
      }));
    },
  });
}

export function useRelatorioDetalhado(
  periodoInicio: string,
  periodoFim: string,
  empresaId?: EscopoEmpresas
) {
  const ids = idsDoEscopo(empresaId);
  return useQuery({
    queryKey: ['relatorio-detalhado', periodoInicio, periodoFim, ids],
    // E-051: sem empresa no escopo, nenhuma requisição.
    enabled: ids.length > 0,
    queryFn: async () => {
      const [receber, pagar] = await Promise.all([
        supabase
          .from('contas_receber')
          .select(
            'id, data_vencimento, data_recebimento, cliente_nome, valor, valor_recebido, status, centros_custo(nome)'
          )
          .in('empresa_id', ids)
          .or(
            `data_vencimento.gte.${valorPostgrest(periodoInicio)},data_recebimento.gte.${valorPostgrest(periodoInicio)}`
          )
          .or(
            `data_vencimento.lte.${valorPostgrest(periodoFim)},data_recebimento.lte.${valorPostgrest(periodoFim)}`
          ),
        supabase
          .from('contas_pagar')
          .select(
            'id, data_vencimento, data_pagamento, fornecedor_nome, valor, valor_pago, status, centros_custo(nome)'
          )
          .in('empresa_id', ids)
          .or(
            `data_vencimento.gte.${valorPostgrest(periodoInicio)},data_pagamento.gte.${valorPostgrest(periodoInicio)}`
          )
          .or(
            `data_vencimento.lte.${valorPostgrest(periodoFim)},data_pagamento.lte.${valorPostgrest(periodoFim)}`
          ),
      ]);
      if (receber.error) throw receber.error;
      if (pagar.error) throw pagar.error;

      const transacoes = [
        ...(receber.data || []).map((r) => ({
          id: r.id,
          data: r.data_recebimento || r.data_vencimento,
          descricao: r.cliente_nome,
          categoria: (r.centros_custo as { nome?: string } | null)?.nome || 'Sem Categoria',
          tipo: 'Receita',
          valor: r.valor,
          status: r.status === 'pago' ? 'Conciliado' : 'Pendente',
        })),
        ...(pagar.data || []).map((p) => ({
          id: p.id,
          data: p.data_pagamento || p.data_vencimento,
          descricao: p.fornecedor_nome,
          categoria: (p.centros_custo as { nome?: string } | null)?.nome || 'Sem Categoria',
          tipo: 'Despesa',
          valor: p.valor,
          status: p.status === 'pago' ? 'Conciliado' : 'Pendente',
        })),
      ];

      return transacoes.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
    },
  });
}
