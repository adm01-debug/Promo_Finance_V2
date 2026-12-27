import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { mustSucceed } from '@/lib/supabase-write';
import { notify } from '@/lib/notify';
import { todayISOLocal } from '@/lib/formatters';

const TITULARES = ['diretora_financeira', 'socio'];

/** Quem está na alçada e quem está fora. Vazio para quem não tem papel nela. */
export function useAusenciasDaAlcada() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['ausencias-alcada', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const [pessoas, ausencias] = await Promise.all([
        supabase.rpc('pessoas_da_alcada'),
        supabase
          .from('ausencias_alcada')
          .select('id, user_id, inicio, fim, motivo, registrada_por')
          .is('encerrada_em', null)
          .gte('fim', todayISOLocal())
          .order('inicio'),
      ]);
      if (pessoas.error) throw pessoas.error;
      if (ausencias.error) throw ausencias.error;
      const todos = pessoas.data ?? [];
      const meus = todos.find((p) => p.user_id === user!.id)?.papeis ?? [];
      const titular = meus.some((p) => TITULARES.includes(p));
      return {
        naAlcada: meus.length > 0,
        titular,
        // Os dois substitutos não registram a falta de ninguém: é ela que dá a assinatura a eles.
        registraOutros:
          titular || (meus.includes('substituto_reserva') && !meus.includes('substituto_diretora')),
        outros: todos.filter((p) => p.user_id !== user!.id),
        ausencias: (ausencias.data ?? []).map((a) => ({
          ...a,
          minha: a.user_id === user!.id,
          nome: todos.find((p) => p.user_id === a.user_id)?.nome ?? 'Pessoa da alçada',
          // Quem marcou, quando não foi a própria pessoa.
          registrou:
            a.registrada_por && a.registrada_por !== a.user_id
              ? (todos.find((p) => p.user_id === a.registrada_por)?.nome ?? 'outra pessoa')
              : null,
        })),
      };
    },
  });
}

/** O que a dupla liberou e ainda não saiu; só os titulares recebem linhas. */
export function useLiberadosPelaDupla() {
  return useQuery({
    queryKey: ['liberados-pela-dupla'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('liberados_pela_dupla');
      if (error) throw error;
      return data ?? [];
    },
  });
}

function useMuda<T>(rodar: (dados: T) => Promise<unknown>, pronto: string, erro: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: rodar,
    onSuccess: () => {
      for (const chave of [
        'ausencias-alcada',
        'situacao-aprovacao-conta',
        'liberados-pela-dupla',
        'solicitacoes-pendentes',
        'solicitacoes-aprovacao',
      ]) {
        void qc.invalidateQueries({ queryKey: [chave] });
      }
      notify.ok(pronto);
    },
    onError: (e: Error) => {
      const original = (e as { cause?: { message?: string } }).cause?.message;
      notify.err(erro, { description: original ?? e.message });
    },
  });
}

export interface NovaAusencia {
  inicio: string;
  fim: string;
  motivo: string;
  /** Outra pessoa da alçada; sem ela, a ausência é de quem está logado. */
  userId?: string;
}

export const useMarcarAusencia = () =>
  useMuda(
    ({ inicio, fim, motivo, userId }: NovaAusencia) =>
      mustSucceed(
        supabase.rpc('marcar_ausencia_alcada', {
          p_inicio: inicio,
          p_fim: fim,
          p_motivo: motivo,
          p_user_id: userId,
        }),
        'marcar a ausência'
      ),
    'Ausência marcada',
    'Não foi possível marcar a ausência'
  );

export const useEncerrarAusencia = () =>
  useMuda(
    async (id: string) => {
      const { error } = await supabase.rpc('encerrar_ausencia_alcada', { p_id: id });
      if (error) throw error;
    },
    'Ausência encerrada',
    'Não foi possível encerrar a ausência'
  );

export const useCancelarLiberacao = () =>
  useMuda(
    async ({ contaId, motivo }: { contaId: string; motivo: string }) => {
      const { error } = await supabase.rpc('cancelar_liberacao_dupla', {
        p_conta_pagar_id: contaId,
        p_motivo: motivo,
      });
      if (error) throw error;
    },
    'Liberação cancelada',
    'Não foi possível cancelar a liberação'
  );
