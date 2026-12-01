import { todayISOLocal, toISOLocal } from '@/lib/formatters';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { toast } from 'sonner';
import { logger } from '@/lib/logger';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';

const ALERTAS_KEY = ['alertas'] as const;
const ALERTAS_NAO_LIDOS_KEY = ['alertas-nao-lidos-count'] as const;
const LIMITE_ALERTAS = 50;
/**
 * Teto da lista que o Header busca em toda página (E-045): o dropdown mostra
 * 5 e o selo usa o contador leve de `useAlertasNaoLidos`, então 20 sobra.
 */
export const LIMITE_ALERTAS_HEADER = 20;

export type PrioridadeAlerta = 'baixa' | 'media' | 'alta' | 'critica';

export interface Alerta {
  id: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  prioridade: PrioridadeAlerta;
  lido: boolean;
  entidade_tipo: string | null;
  entidade_id: string | null;
  acao_url: string | null;
  user_id: string | null;
  created_at: string;
}

export async function buscarAlertas(
  empresaId: string | null,
  limite: number = LIMITE_ALERTAS
): Promise<Alerta[]> {
  const { data, error } = await supabase
    .from('alertas')
    .select('*')
    .eq('empresa_id', exigirEmpresa(empresaId))
    .order('created_at', { ascending: false })
    .limit(limite);

  if (error) throw error;

  return (data || []).map((alerta) => ({
    id: alerta.id,
    tipo: alerta.tipo,
    titulo: alerta.titulo,
    mensagem: alerta.mensagem ?? '',
    prioridade: alerta.prioridade as PrioridadeAlerta,
    lido: alerta.lido ?? false,
    entidade_tipo: alerta.entidade_tipo,
    entidade_id: alerta.entidade_id,
    acao_url: alerta.acao_url,
    user_id: alerta.user_id,
    created_at: alerta.created_at,
  }));
}

export function useAlertas({ limite = LIMITE_ALERTAS }: { limite?: number } = {}) {
  const { currentEmpresaId } = useEmpresaScope();

  return useQuery({
    // O escopo entra na chave para não vazar cache entre empresas.
    queryKey: [...ALERTAS_KEY, currentEmpresaId ?? 'sem-empresa', limite],
    enabled: !!currentEmpresaId,
    queryFn: () => buscarAlertas(currentEmpresaId, limite),
  });
}

export function useAlertasNaoLidos() {
  const { currentEmpresaId } = useEmpresaScope();

  return useQuery({
    queryKey: [...ALERTAS_NAO_LIDOS_KEY, currentEmpresaId ?? 'sem-empresa'],
    enabled: !!currentEmpresaId,
    queryFn: async (): Promise<number> => {
      // `head: true` não traz linhas; `estimated` conta exato até o teto do
      // PostgREST e usa a estimativa do planner acima dele (E-045), então o
      // selo continua preciso nos números pequenos sem COUNT(*) caro.
      const { count, error } = await supabase
        .from('alertas')
        .select('id', { count: 'estimated', head: true })
        .eq('lido', false)
        .eq('empresa_id', exigirEmpresa(currentEmpresaId));

      if (error) throw error;
      return count || 0;
    },
  });
}

export function useMarcarAlertaComoLido() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (alertaId: string) => {
      const { error } = await supabase.from('alertas').update({ lido: true }).eq('id', alertaId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALERTAS_KEY });
      queryClient.invalidateQueries({ queryKey: ALERTAS_NAO_LIDOS_KEY });
    },
    onError: (error) => {
      logger.error('[useAlertas] Erro ao marcar alerta como lido:', error);
      toast.error('Erro ao marcar alerta como lido');
    },
  });
}

export function useMarcarTodosAlertasComoLidos() {
  const queryClient = useQueryClient();
  const { currentEmpresaId } = useEmpresaScope();

  return useMutation({
    mutationFn: async () => {
      if (!currentEmpresaId) throw new Error('Nenhuma empresa selecionada');

      const { error } = await supabase
        .from('alertas')
        .update({ lido: true })
        .eq('lido', false)
        .eq('empresa_id', currentEmpresaId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALERTAS_KEY });
      queryClient.invalidateQueries({ queryKey: ALERTAS_NAO_LIDOS_KEY });
      toast.success('Todos alertas marcados como lidos');
    },
    onError: (error) => {
      logger.error('[useAlertas] Erro ao marcar alertas como lidos:', error);
      toast.error('Erro ao marcar alertas como lidos');
    },
  });
}

export function useCriarAlerta() {
  const queryClient = useQueryClient();
  const { currentEmpresaId } = useEmpresaScope();

  return useMutation({
    mutationFn: async (alerta: {
      tipo: string;
      titulo: string;
      mensagem: string;
      prioridade?: PrioridadeAlerta;
      entidade_tipo?: string;
      entidade_id?: string;
      acao_url?: string;
    }) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from('alertas')
        .insert({
          tipo: alerta.tipo,
          titulo: alerta.titulo,
          mensagem: alerta.mensagem,
          prioridade: alerta.prioridade || 'media',
          entidade_tipo: alerta.entidade_tipo,
          entidade_id: alerta.entidade_id,
          acao_url: alerta.acao_url,
          empresa_id: currentEmpresaId,
          user_id: user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALERTAS_KEY });
      queryClient.invalidateQueries({ queryKey: ALERTAS_NAO_LIDOS_KEY });
    },
    onError: (error) => {
      logger.error('[useAlertas] Erro ao criar alerta:', error);
      toast.error('Erro ao criar alerta');
    },
  });
}

// Função utilitária para gerar alertas automáticos baseados em regras de negócio
export async function gerarAlertasAutomaticos() {
  const hoje = todayISOLocal();
  const emTresDias = toISOLocal(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000));

  // Buscar contas a pagar próximas do vencimento
  const { data: contasPagar, error: erroContasPagar } = await supabase
    .from('contas_pagar')
    .select('id, descricao, valor, data_vencimento, fornecedor_nome')
    .lte('data_vencimento', emTresDias)
    .gte('data_vencimento', hoje)
    .eq('status', 'pendente');
  if (erroContasPagar) throw erroContasPagar;

  // Buscar contas a receber vencidas
  const { data: contasVencidas, error: erroContasVencidas } = await supabase
    .from('contas_receber')
    .select('id, descricao, valor, data_vencimento, cliente_nome')
    .lt('data_vencimento', hoje)
    .in('status', ['pendente', 'vencido']);
  if (erroContasVencidas) throw erroContasVencidas;

  return {
    contasProximasVencimento: contasPagar || [],
    contasVencidas: contasVencidas || [],
  };
}
