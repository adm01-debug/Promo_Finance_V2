import { todayISOLocal, toISOLocal } from '@/lib/formatters';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { differenceInDays, parseISO, subDays } from 'date-fns';
import { useAuth } from '@/hooks/useAuth';
import { valorRecebidoEfetivo } from '@/lib/financeiro/valor-recebido-efetivo';
import { statusQuitados } from '@/lib/financeiro/status-titulo';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { valorPostgrest } from '@/lib/postgrest-filtros';

export interface ContaVencida {
  id: string;
  cliente_nome: string;
  cliente_id: string | null;
  valor: number;
  valor_recebido: number | null;
  data_vencimento: string;
  etapa_cobranca: 'preventiva' | 'lembrete' | 'cobranca' | 'negociacao' | 'juridico' | null;
  status: 'pago' | 'pendente' | 'vencido' | 'parcial' | 'cancelado' | 'atrasado';
  dias_atraso: number;
  score?: number | null;
}

export interface AgingData {
  faixa: string;
  valor: number;
  qtd: number;
}

export interface TopDevedor {
  cliente_id: string | null;
  cliente_nome: string;
  valor_total: number;
  dias_atraso: number;
  score: number | null;
  qtd_titulos: number;
  conta_ids: string[];
}

export interface CobrancaKPIs {
  totalVencido: number;
  totalRecuperado: number;
  taxaRecuperacao: number;
  qtdVencidas: number;
  qtdRecuperadas: number;
}

export interface EtapaCount {
  etapa: string;
  count: number;
  valor: number;
}

export function useContasVencidas() {
  const { currentEmpresaId } = useAuth();
  return useQuery({
    queryKey: ['contas-vencidas', currentEmpresaId],
    enabled: !!currentEmpresaId,
    queryFn: async (): Promise<ContaVencida[]> => {
      const empresaId = exigirEmpresa(currentEmpresaId);
      const hoje = todayISOLocal();

      let query = supabase
        .from('contas_receber')
        .select(
          `
          id,
          cliente_nome,
          cliente_id,
          valor,
          valor_recebido,
          data_vencimento,
          etapa_cobranca,
          status,
          clientes:cliente_id (score)
        `
        )
        .or(`status.eq.vencido,and(status.eq.pendente,data_vencimento.lt.${valorPostgrest(hoje)})`);

      query = query.eq('empresa_id', empresaId);

      const { data, error } = await query.order('data_vencimento', { ascending: true });

      if (error) throw error;

      return (data || []).map((conta) => ({
        id: conta.id,
        cliente_nome: conta.cliente_nome,
        cliente_id: conta.cliente_id,
        valor: conta.valor,
        valor_recebido: conta.valor_recebido,
        data_vencimento: conta.data_vencimento,
        etapa_cobranca: conta.etapa_cobranca,
        status: conta.status,
        dias_atraso: differenceInDays(new Date(), parseISO(conta.data_vencimento)),
        score: conta.clientes?.score || null,
      })) as ContaVencida[];
    },
  });
}

export function useCobrancaKPIs() {
  const { currentEmpresaId } = useAuth();
  return useQuery({
    queryKey: ['cobranca-kpis', currentEmpresaId],
    enabled: !!currentEmpresaId,
    queryFn: async (): Promise<CobrancaKPIs> => {
      const empresaId = exigirEmpresa(currentEmpresaId);
      const hoje = todayISOLocal();
      const trintaDiasAtras = toISOLocal(subDays(new Date(), 30));

      // Buscar contas vencidas (não pagas)
      let vencidasQuery = supabase
        .from('contas_receber')
        .select('id, valor, valor_recebido')
        .or(`status.eq.vencido,and(status.eq.pendente,data_vencimento.lt.${valorPostgrest(hoje)})`);

      vencidasQuery = vencidasQuery.eq('empresa_id', empresaId);

      const { data: vencidas, error: errorVencidas } = await vencidasQuery;

      if (errorVencidas) throw errorVencidas;

      // Buscar contas recuperadas (pagas nos últimos 30 dias que estavam vencidas)
      let recuperadasQuery = supabase
        .from('contas_receber')
        .select('id, valor, valor_recebido, data_recebimento, data_vencimento, metadata')
        .in('status', statusQuitados('contas_receber'))
        .gte('data_recebimento', trintaDiasAtras);

      recuperadasQuery = recuperadasQuery.eq('empresa_id', empresaId);

      const { data: recuperadasAll, error: errorRecuperadas } = await recuperadasQuery;

      if (errorRecuperadas) throw errorRecuperadas;

      // Filtrar as que foram pagas após o vencimento
      const recuperadas = (recuperadasAll || []).filter(
        (c) => c.data_recebimento && c.data_vencimento && c.data_recebimento > c.data_vencimento
      );

      const totalVencido = (vencidas || []).reduce(
        (sum, c) => sum + (c.valor - (c.valor_recebido || 0)),
        0
      );
      const totalRecuperado = (recuperadas || []).reduce(
        (sum, c) => sum + valorRecebidoEfetivo(c),
        0
      );
      const qtdVencidas = vencidas?.length || 0;
      const qtdRecuperadas = recuperadas?.length || 0;

      // Taxa de recuperação
      const taxaRecuperacao =
        totalVencido + totalRecuperado > 0
          ? (totalRecuperado / (totalVencido + totalRecuperado)) * 100
          : 0;

      return {
        totalVencido,
        totalRecuperado,
        taxaRecuperacao: Math.round(taxaRecuperacao * 10) / 10,
        qtdVencidas,
        qtdRecuperadas,
      };
    },
  });
}

export function useAgingData() {
  const { currentEmpresaId } = useAuth();
  return useQuery({
    queryKey: ['aging-inadimplencia', currentEmpresaId],
    enabled: !!currentEmpresaId,
    queryFn: async (): Promise<AgingData[]> => {
      const empresaId = exigirEmpresa(currentEmpresaId);
      const hoje = todayISOLocal();

      let query = supabase
        .from('contas_receber')
        .select('id, valor, valor_recebido, data_vencimento')
        .or(`status.eq.vencido,and(status.eq.pendente,data_vencimento.lt.${valorPostgrest(hoje)})`);

      query = query.eq('empresa_id', empresaId);

      const { data, error } = await query;

      if (error) throw error;

      const faixas = [
        { label: '1-7d', min: 1, max: 7 },
        { label: '8-15d', min: 8, max: 15 },
        { label: '16-30d', min: 16, max: 30 },
        { label: '31-60d', min: 31, max: 60 },
        { label: '60+d', min: 61, max: Infinity },
      ];

      return faixas.map((faixa) => {
        const contasFaixa = (data || []).filter((conta) => {
          const dias = differenceInDays(new Date(), parseISO(conta.data_vencimento));
          return dias >= faixa.min && dias <= faixa.max;
        });

        return {
          faixa: faixa.label,
          valor: contasFaixa.reduce((sum, c) => sum + (c.valor - (c.valor_recebido || 0)), 0),
          qtd: contasFaixa.length,
        };
      });
    },
  });
}

export function useTopDevedores(limit: number = 10) {
  const { currentEmpresaId } = useAuth();
  return useQuery({
    queryKey: ['top-devedores', limit, currentEmpresaId],
    enabled: !!currentEmpresaId,
    queryFn: async (): Promise<TopDevedor[]> => {
      const empresaId = exigirEmpresa(currentEmpresaId);
      const hoje = todayISOLocal();

      let query = supabase
        .from('contas_receber')
        .select(
          `
          id,
          cliente_id,
          cliente_nome,
          valor,
          valor_recebido,
          data_vencimento,
          clientes:cliente_id (score)
        `
        )
        .or(`status.eq.vencido,and(status.eq.pendente,data_vencimento.lt.${valorPostgrest(hoje)})`);

      query = query.eq('empresa_id', empresaId);

      const { data, error } = await query;

      if (error) throw error;

      const devedoresPorCliente = (data || []).reduce((acc: Record<string, TopDevedor>, conta) => {
        const key = (conta.cliente_id || conta.cliente_nome) as string;
        if (!acc[key]) {
          acc[key] = {
            cliente_id: conta.cliente_id,
            cliente_nome: conta.cliente_nome ?? '',
            valor_total: 0,
            dias_atraso: 0,
            score: conta.clientes?.score || null,
            qtd_titulos: 0,
            conta_ids: [],
          };
        }
        acc[key].valor_total += (conta.valor || 0) - (conta.valor_recebido || 0);
        acc[key].qtd_titulos += 1;
        acc[key].conta_ids.push(conta.id);
        const diasAtraso = differenceInDays(new Date(), parseISO(conta.data_vencimento));
        if (diasAtraso > acc[key].dias_atraso) {
          acc[key].dias_atraso = diasAtraso;
        }
        return acc;
      }, {});

      return (Object.values(devedoresPorCliente) as TopDevedor[])
        .sort((a, b) => b.valor_total - a.valor_total)
        .slice(0, limit);
    },
  });
}

export function useEtapasCobranca() {
  const { currentEmpresaId } = useAuth();
  return useQuery({
    queryKey: ['etapas-cobranca', currentEmpresaId],
    enabled: !!currentEmpresaId,
    queryFn: async (): Promise<EtapaCount[]> => {
      const empresaId = exigirEmpresa(currentEmpresaId);
      const hoje = todayISOLocal();

      let query = supabase
        .from('contas_receber')
        .select('id, valor, valor_recebido, etapa_cobranca')
        .or(`status.eq.vencido,and(status.eq.pendente,data_vencimento.lt.${valorPostgrest(hoje)})`);

      query = query.eq('empresa_id', empresaId);

      const { data, error } = await query;

      if (error) throw error;

      const etapas: Array<'preventiva' | 'lembrete' | 'cobranca' | 'negociacao' | 'juridico'> = [
        'preventiva',
        'lembrete',
        'cobranca',
        'negociacao',
        'juridico',
      ];

      return etapas.map((etapa) => {
        const contasEtapa = (data || []).filter((c) => c.etapa_cobranca === etapa);
        return {
          etapa,
          count: contasEtapa.length,
          valor: contasEtapa.reduce((sum, c) => sum + (c.valor - (c.valor_recebido || 0)), 0),
        };
      });
    },
  });
}

export const ETAPAS_COBRANCA = [
  'preventiva',
  'lembrete',
  'cobranca',
  'negociacao',
  'juridico',
] as const satisfies ReadonlyArray<NonNullable<ContaVencida['etapa_cobranca']>>;

/** Muda à mão a etapa de cobrança do título e acompanha no status da régua. */
export function useUpdateEtapaCobranca() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, etapa }: { id: string; etapa: (typeof ETAPAS_COBRANCA)[number] }) => {
      // Sem permissão a RLS não devolve erro, só nenhuma linha: `maybeSingle` pega esse caso.
      const { data: conta, error } = await supabase
        .from('contas_receber')
        .update({ etapa_cobranca: etapa })
        .eq('id', id)
        .select('cliente_id, empresa_id')
        .maybeSingle();
      if (error) throw error;
      if (!conta) throw new Error('Você não tem permissão para mudar a etapa deste título.');

      // `conta_receber_id` não é único nesta tabela, então não dá para usar upsert por ele.
      const { data: atualizados, error: erroStatus } = await supabase
        .from('regua_cobranca_status')
        .update({ etapa_atual: etapa })
        .eq('conta_receber_id', id)
        .select('id');
      if (erroStatus) throw erroStatus;
      if (atualizados.length > 0) return;

      const { error: erroInclusao } = await supabase.from('regua_cobranca_status').insert({
        conta_receber_id: id,
        cliente_id: conta.cliente_id,
        empresa_id: conta.empresa_id,
        etapa_atual: etapa,
        status_cobranca: 'pendente',
      });
      if (erroInclusao) throw erroInclusao;
    },
    onSuccess: () => toast.success('Etapa de cobrança atualizada.'),
    onError: (e: Error) => toast.error(`Não foi possível mudar a etapa: ${e.message}`),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['contas-vencidas'] });
      queryClient.invalidateQueries({ queryKey: ['etapas-cobranca'] });
      queryClient.invalidateQueries({ queryKey: ['regua-cobranca-status'] });
      queryClient.invalidateQueries({ queryKey: ['contas-receber'] });
    },
  });
}

export function useReguaCobrancaStatus() {
  const { currentEmpresaId } = useAuth();
  return useQuery({
    queryKey: ['regua-cobranca-status', currentEmpresaId],
    enabled: !!currentEmpresaId,
    queryFn: async () => {
      const empresaId = exigirEmpresa(currentEmpresaId);
      let query = supabase.from('regua_cobranca_status').select('*');
      query = query.eq('empresa_id', empresaId);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}
