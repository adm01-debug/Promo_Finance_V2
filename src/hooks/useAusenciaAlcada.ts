import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { mustSucceed } from '@/lib/supabase-write';
import { notify } from '@/lib/notify';
import { todayISOLocal } from '@/lib/formatters';

const CHAVE = 'minha-ausencia-alcada';

/** O papel da pessoa logada na alçada e as ausências que ela marcou de hoje em diante. */
export function useMinhaAusencia() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [CHAVE, user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const id = user!.id;
      const [papeis, ausencias] = await Promise.all([
        supabase
          .from('papeis_alcada_pagamento')
          .select('papel')
          .eq('user_id', id)
          .eq('ativo', true),
        supabase
          .from('ausencias_alcada')
          .select('id, inicio, fim, motivo')
          .eq('user_id', id)
          .is('encerrada_em', null)
          .gte('fim', todayISOLocal())
          .order('inicio'),
      ]);
      if (papeis.error) throw papeis.error;
      if (ausencias.error) throw ausencias.error;
      return { papeis: (papeis.data ?? []).map((p) => p.papel), ausencias: ausencias.data ?? [] };
    },
  });
}

function useMudaAusencia<T>(rodar: (dados: T) => Promise<unknown>, pronto: string, erro: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: rodar,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [CHAVE] });
      void qc.invalidateQueries({ queryKey: ['situacao-aprovacao-conta'] });
      notify.ok(pronto);
    },
    onError: (e: Error) => {
      const original = (e as { cause?: { message?: string } }).cause?.message;
      notify.err(erro, { description: original ?? e.message });
    },
  });
}

export const useMarcarAusencia = () =>
  useMudaAusencia(
    ({ inicio, fim, motivo }: { inicio: string; fim: string; motivo: string }) =>
      mustSucceed(
        supabase.rpc('marcar_ausencia_alcada', { p_inicio: inicio, p_fim: fim, p_motivo: motivo }),
        'marcar a ausência'
      ),
    'Ausência marcada',
    'Não foi possível marcar a ausência'
  );

export const useEncerrarAusencia = () =>
  useMudaAusencia(
    async (id: string) => {
      const { error } = await supabase.rpc('encerrar_ausencia_alcada', { p_id: id });
      if (error) throw error;
    },
    'Ausência encerrada',
    'Não foi possível encerrar a ausência'
  );
