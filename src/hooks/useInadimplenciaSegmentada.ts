import { parseDateOnly, todayISOLocal, toISOLocal } from '@/lib/formatters';

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';
import { exigirEmpresa } from '@/lib/escopoEmpresa';

interface ContaRamoRow {
  valor: number;
  valor_recebido: number | null;
  data_vencimento: string;
  clientes: { ramo_atividade: string | null } | null;
}

interface AlertaPreditivoRow {
  id: string;
  titulo: string;
  descricao: string | null;
  probabilidade: number | null;
  valor_estimado: number | null;
  data_prevista: string | null;
  status: string | null;
}

export interface PredicaoInadimplencia {
  id: string;
  tipo: string;
  titulo: string;
  descricao: string;
  probabilidade: number;
  impacto_estimado: number;
  data_previsao: string;
  prioridade: 'baixa' | 'media' | 'alta' | 'critica';
  status: string;
}

export interface VendedorData {
  id: string;
  nome: string;
  meta_mensal: number | null;
}

export type Vendedor = VendedorData;

export interface InadimplenciaPorRamo {
  ramo: string;
  total_contas: number;
  total_vencido: number;
  valor_total: number;
  valor_vencido: number;
  taxa_inadimplencia: number;
  dias_atraso_medio: number;
}

export interface InadimplenciaPorVendedor {
  vendedor_id: string;
  vendedor_nome: string;
  total_contas: number;
  total_vencido: number;
  valor_total: number;
  valor_vencido: number;
  taxa_inadimplencia: number;
  dias_atraso_medio: number;
  meta_mensal: number;
  atingimento_meta: number;
}

// Escopo de empresa (E-052): as quatro leituras abaixo eram globais (chave
// estática, sem filtro) e misturavam carteiras de todas as empresas. Agora
// filtram sempre pela empresa ativa; sem empresa nenhuma consulta sai.
export function useInadimplenciaPorRamo() {
  const { currentEmpresaId } = useEmpresaScope();
  return useQuery({
    queryKey: ['inadimplencia-por-ramo', currentEmpresaId],
    enabled: !!currentEmpresaId,
    queryFn: async () => {
      const empresaId = exigirEmpresa(currentEmpresaId);
      const hoje = todayISOLocal();

      const { data: contas, error } = await supabase
        .from('contas_receber')
        .select(
          `
          id,
          valor,
          valor_recebido,
          data_vencimento,
          status,
          cliente_id,
          clientes!inner(ramo_atividade)
        `
        )
        .eq('empresa_id', empresaId)
        .in('status', ['pendente', 'vencido', 'parcial']);

      if (error) throw error;

      const porRamo = new Map<
        string,
        {
          total_contas: number;
          total_vencido: number;
          valor_total: number;
          valor_vencido: number;
          dias_atraso_total: number;
        }
      >();

      (contas as ContaRamoRow[] | null)?.forEach((conta) => {
        const ramo = conta.clientes?.ramo_atividade || 'Não informado';
        const valorPendente = conta.valor - (conta.valor_recebido || 0);
        const isVencido = conta.data_vencimento < hoje;
        const diasAtraso = isVencido
          ? Math.floor(
              (new Date().getTime() - parseDateOnly(conta.data_vencimento).getTime()) /
                (1000 * 60 * 60 * 24)
            )
          : 0;

        if (!porRamo.has(ramo)) {
          porRamo.set(ramo, {
            total_contas: 0,
            total_vencido: 0,
            valor_total: 0,
            valor_vencido: 0,
            dias_atraso_total: 0,
          });
        }

        const stats = porRamo.get(ramo)!;
        stats.total_contas++;
        stats.valor_total += valorPendente;

        if (isVencido) {
          stats.total_vencido++;
          stats.valor_vencido += valorPendente;
          stats.dias_atraso_total += diasAtraso;
        }
      });

      const resultado: InadimplenciaPorRamo[] = [];
      porRamo.forEach((stats, ramo) => {
        resultado.push({
          ramo,
          total_contas: stats.total_contas,
          total_vencido: stats.total_vencido,
          valor_total: stats.valor_total,
          valor_vencido: stats.valor_vencido,
          taxa_inadimplencia:
            stats.total_contas > 0 ? (stats.total_vencido / stats.total_contas) * 100 : 0,
          dias_atraso_medio:
            stats.total_vencido > 0 ? stats.dias_atraso_total / stats.total_vencido : 0,
        });
      });

      return resultado.sort((a, b) => b.taxa_inadimplencia - a.taxa_inadimplencia);
    },
  });
}

export function useInadimplenciaPorVendedor() {
  const { currentEmpresaId } = useEmpresaScope();
  return useQuery({
    queryKey: ['inadimplencia-por-vendedor', currentEmpresaId],
    enabled: !!currentEmpresaId,
    queryFn: async () => {
      const empresaId = exigirEmpresa(currentEmpresaId);
      const hoje = todayISOLocal();
      const inicioMes = toISOLocal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

      const { data: vendedores, error: vendedoresError } = await supabase
        .from('vendedores')
        .select('*')
        .eq('empresa_id', empresaId)
        .eq('ativo', true);

      if (vendedoresError) throw vendedoresError;

      const { data: contas, error: contasError } = await supabase
        .from('contas_receber')
        .select('*')
        .eq('empresa_id', empresaId)
        .not('vendedor_id', 'is', null);

      if (contasError) throw contasError;

      const { data: recebidosMes, error: recebidosError } = await supabase
        .from('contas_receber')
        .select('vendedor_id, valor_recebido')
        .eq('empresa_id', empresaId)
        .eq('status', 'pago')
        .gte('data_recebimento', inicioMes)
        .not('vendedor_id', 'is', null);

      if (recebidosError) throw recebidosError;

      const recebidoPorVendedor = new Map<string, number>();
      recebidosMes?.forEach((r) => {
        const atual = recebidoPorVendedor.get(r.vendedor_id as string) || 0;
        recebidoPorVendedor.set(r.vendedor_id as string, atual + (r.valor_recebido || 0));
      });

      const porVendedor = new Map<
        string,
        {
          total_contas: number;
          total_vencido: number;
          valor_total: number;
          valor_vencido: number;
          dias_atraso_total: number;
        }
      >();

      contas?.forEach((conta) => {
        if (!conta.vendedor_id) return;

        const valorPendente = conta.valor - (conta.valor_recebido || 0);
        const isVencido = conta.data_vencimento < hoje && conta.status !== 'pago';
        const diasAtraso = isVencido
          ? Math.floor(
              (new Date().getTime() - parseDateOnly(conta.data_vencimento).getTime()) /
                (1000 * 60 * 60 * 24)
            )
          : 0;

        if (!porVendedor.has(conta.vendedor_id)) {
          porVendedor.set(conta.vendedor_id, {
            total_contas: 0,
            total_vencido: 0,
            valor_total: 0,
            valor_vencido: 0,
            dias_atraso_total: 0,
          });
        }

        const stats = porVendedor.get(conta.vendedor_id)!;
        stats.total_contas++;
        stats.valor_total += valorPendente;

        if (isVencido) {
          stats.total_vencido++;
          stats.valor_vencido += valorPendente;
          stats.dias_atraso_total += diasAtraso;
        }
      });

      const resultado: InadimplenciaPorVendedor[] = [];

      (vendedores as VendedorData[] | null)?.forEach((vendedor) => {
        const stats = porVendedor.get(vendedor.id) || {
          total_contas: 0,
          total_vencido: 0,
          valor_total: 0,
          valor_vencido: 0,
          dias_atraso_total: 0,
        };

        const recebidoMes = recebidoPorVendedor.get(vendedor.id) || 0;
        const metaMensal = vendedor.meta_mensal || 0;

        resultado.push({
          vendedor_id: vendedor.id,
          vendedor_nome: vendedor.nome,
          total_contas: stats.total_contas,
          total_vencido: stats.total_vencido,
          valor_total: stats.valor_total,
          valor_vencido: stats.valor_vencido,
          taxa_inadimplencia:
            stats.total_contas > 0 ? (stats.total_vencido / stats.total_contas) * 100 : 0,
          dias_atraso_medio:
            stats.total_vencido > 0 ? stats.dias_atraso_total / stats.total_vencido : 0,
          meta_mensal: metaMensal,
          atingimento_meta: metaMensal > 0 ? (recebidoMes / metaMensal) * 100 : 0,
        });
      });

      return resultado.sort((a, b) => b.taxa_inadimplencia - a.taxa_inadimplencia);
    },
  });
}

export function usePrevisoesInadimplencia() {
  const { currentEmpresaId } = useEmpresaScope();
  return useQuery({
    queryKey: ['previsoes-inadimplencia', currentEmpresaId],
    enabled: !!currentEmpresaId,
    queryFn: async () => {
      // Prioriza dados reais da tabela de alertas_preditivos (Predictive Engine 10/10)
      const { data, error } = await supabase
        .from('alertas_preditivos')
        .select('*')
        .eq('empresa_id', exigirEmpresa(currentEmpresaId))
        .eq('tipo', 'inadimplencia')
        .eq('status', 'pendente')
        .order('probabilidade', { ascending: false });

      if (error) throw error;

      // Se não houver alertas pré-gerados, retornamos vazio para que o front processe via algoritmo local
      // ou podemos disparar um RPC aqui para gerar novos alertas baseados em buckets
      return (data || []).map((item: AlertaPreditivoRow) => {
        const probabilidade = item.probabilidade ?? 0;
        return {
          id: item.id,
          tipo: 'inadimplencia',
          titulo: item.titulo,
          descricao: item.descricao ?? '',
          probabilidade,
          impacto_estimado: item.valor_estimado ?? 0,
          data_previsao: item.data_prevista ?? '',
          prioridade: probabilidade > 80 ? 'alta' : probabilidade > 50 ? 'media' : 'baixa',
          status: item.status ?? 'pendente',
        };
      }) as PredicaoInadimplencia[];
    },
  });
}

export function useRamosAtividade() {
  const { currentEmpresaId } = useEmpresaScope();
  return useQuery({
    queryKey: ['ramos-atividade', currentEmpresaId],
    enabled: !!currentEmpresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('clientes')
        .select('ramo_atividade')
        .eq('empresa_id', exigirEmpresa(currentEmpresaId))
        .not('ramo_atividade', 'is', null);

      if (error) throw error;

      const ramos = [...new Set(data?.map((c) => c.ramo_atividade).filter(Boolean))];
      return ramos.sort();
    },
  });
}
