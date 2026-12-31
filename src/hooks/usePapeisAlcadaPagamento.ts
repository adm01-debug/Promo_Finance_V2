import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export type PapelAlcada =
  | 'analista_financeiro'
  | 'diretora_financeira'
  | 'socio'
  | 'substituto_diretora'
  | 'substituto_reserva';

export interface PapelAlcadaPagamento {
  id: string;
  user_id: string;
  papel: PapelAlcada;
  ativo: boolean;
  created_at: string;
  profile: {
    email: string;
    full_name: string | null;
  } | null;
}

/**
 * Quem aprova pagamento a fornecedor hoje (RB-010 / RB-228 parte 2).
 * Nomes vêm de pessoas_da_alcada: a RLS de profiles só deixa cada um ler o
 * próprio perfil, então a lista aparecia com UUID no lugar do nome.
 */
export function usePapeisAlcadaPagamento() {
  return useQuery({
    queryKey: ['papeis-alcada-pagamento'],
    queryFn: async () => {
      const { data: papeis, error: papeisError } = await supabase
        .from('papeis_alcada_pagamento')
        .select('id, user_id, papel, ativo, created_at')
        .order('created_at', { ascending: false });
      if (papeisError) throw papeisError;

      const userIds = [...new Set((papeis ?? []).map((p) => p.user_id))];
      const { data: profiles, error: profilesError } =
        userIds.length > 0
          ? await supabase.rpc('profiles_da_alcada')
          : { data: [], error: null };
      if (profilesError) throw profilesError;

      const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

      return (papeis ?? []).map((p) => ({
        ...p,
        papel: p.papel as PapelAlcada,
        profile: profileMap.get(p.user_id) ?? null,
      })) as PapelAlcadaPagamento[];    },
  });
}

/** Lista de usuários elegível para receber um papel de alçada. */
export function useUsuariosParaAlcada() {
  return useQuery({
    queryKey: ['usuarios-para-alcada'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('profiles_da_alcada');
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Atribui o papel (reativa se já existiu, respeitando o UNIQUE(user_id, papel)). */
export function useAtribuirPapelAlcada() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, papel }: { userId: string; papel: PapelAlcada }) => {
      const { data: existente, error: erroExistente } = await supabase
        .from('papeis_alcada_pagamento')
        .select('id, ativo')
        .eq('user_id', userId)
        .eq('papel', papel)
        .maybeSingle();
      if (erroExistente) throw erroExistente;

      if (existente) {
        if (existente.ativo) return existente;
        const { error } = await supabase
          .from('papeis_alcada_pagamento')
          .update({ ativo: true })
          .eq('id', existente.id);
        if (error) throw error;
        return existente;
      }

      const { error } = await supabase
        .from('papeis_alcada_pagamento')
        .insert({ user_id: userId, papel });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['papeis-alcada-pagamento'] });
      toast.success('Papel de alçada atribuído');
    },
    onError: () => {
      toast.error('Não foi possível atribuir o papel de alçada');
    },
  });
}

/** Desativa o papel (mantém o histórico; RLS admin-only cobre a UPDATE). */
export function useRevogarPapelAlcada() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('papeis_alcada_pagamento')
        .update({ ativo: false })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['papeis-alcada-pagamento'] });
      toast.success('Papel de alçada revogado');
    },
    onError: () => {
      toast.error('Não foi possível revogar o papel de alçada');
    },
  });
}
