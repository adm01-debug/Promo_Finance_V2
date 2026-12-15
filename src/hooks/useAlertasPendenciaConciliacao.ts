import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { toISOLocal } from '@/lib/formatters';
import { logger } from '@/lib/logger';

/**
 * Pendência de conciliação: transação bancária importada que ficou mais de N
 * dias sem conciliar. A regra vive em `gerar_alertas_pendencias_conciliacao`
 * (migration 20261214170000), chamada todo dia às 08:20 UTC pelo cron
 * `gerar-alertas-pendencia-conciliacao-diario` e, sob demanda, pelo botão do
 * painel de conciliação.
 */
export const DIAS_PENDENCIA_CONCILIACAO = 7;

const PENDENCIAS_KEY = ['conciliacao', 'pendencias-antigas'] as const;
const ALERTAS_PENDENCIA_KEY = ['conciliacao', 'alertas-pendencia'] as const;

function dataCorte(dias: number): string {
  const corte = new Date();
  corte.setDate(corte.getDate() - dias);
  return toISOLocal(corte);
}

/** Quantas transações estão sem conciliação há mais de `dias` dias. */
export function usePendenciasConciliacaoAntigas(dias: number = DIAS_PENDENCIA_CONCILIACAO) {
  return useQuery({
    queryKey: [...PENDENCIAS_KEY, dias],
    queryFn: async (): Promise<number> => {
      // O isolamento por empresa vem da RLS de transacoes_bancarias (a conta
      // bancária carrega a empresa), como nas outras consultas da conciliação.
      const { count, error } = await supabase
        .from('transacoes_bancarias')
        .select('id', { count: 'exact', head: true })
        .eq('conciliada', false)
        .is('deleted_at', null)
        .lt('data', dataCorte(dias));

      if (error) throw error;
      return count ?? 0;
    },
  });
}

/** Alertas de pendência ainda não lidos na empresa em escopo. */
export function useAlertasPendenciaConciliacaoAbertos() {
  const { currentEmpresaId } = useEmpresaScope();

  return useQuery({
    queryKey: [...ALERTAS_PENDENCIA_KEY, currentEmpresaId ?? 'sem-empresa'],
    enabled: !!currentEmpresaId,
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from('alertas')
        .select('id', { count: 'exact', head: true })
        .eq('tipo', 'pendencia_conciliacao')
        .eq('lido', false)
        .eq('empresa_id', exigirEmpresa(currentEmpresaId));

      if (error) throw error;
      return count ?? 0;
    },
  });
}

/** Roda a regra agora; a própria função deduplica em 7 dias por transação. */
export function useGerarAlertasPendenciaConciliacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dias: number = DIAS_PENDENCIA_CONCILIACAO): Promise<number> => {
      const { data, error } = await supabaseDyn.rpc('gerar_alertas_pendencias_conciliacao', {
        p_dias_limite: dias,
      });

      if (error) throw error;
      return Number(data ?? 0);
    },
    onSuccess: (criados) => {
      queryClient.invalidateQueries({ queryKey: ALERTAS_PENDENCIA_KEY });
      queryClient.invalidateQueries({ queryKey: PENDENCIAS_KEY });
      queryClient.invalidateQueries({ queryKey: ['alertas'] });
      queryClient.invalidateQueries({ queryKey: ['alertas-nao-lidos-count'] });
      toast.success(
        criados > 0
          ? `${criados} alerta(s) de pendência de conciliação criados`
          : 'Nenhuma pendência nova para alertar'
      );
    },
    onError: (error) => {
      logger.error('[useAlertasPendenciaConciliacao] falha ao gerar alertas:', error);
      toast.error('Não foi possível gerar os alertas de pendência de conciliação');
    },
  });
}
