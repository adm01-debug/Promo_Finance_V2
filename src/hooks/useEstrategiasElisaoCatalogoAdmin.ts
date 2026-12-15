import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type {
  EstrategiaInsert,
  EstrategiaRow,
} from '@/pages/tributario/oportunidades-elisao/catalogo/catalogo-schema';

/**
 * Catálogo administrável public.estrategias_elisao (17 linhas). RLS: SELECT para
 * authenticated; escrita só admin (has_role). Distinto de `estrategias_elisao_catalogo`,
 * consumido pelo motor em useOportunidadesElisao (chave de cache própria).
 */
export const ESTRATEGIAS_ELISAO_KEY = ['estrategias_elisao', 'lista'] as const;

const mensagemErro = (error: { code?: string; message: string }): string =>
  error.code === '23505'
    ? 'Já existe uma estratégia com este código.'
    : error.code === '42501'
      ? 'Sem permissão: apenas administradores alteram o catálogo.'
      : error.message;

export function useEstrategiasElisaoCatalogoAdmin() {
  const queryClient = useQueryClient();

  const lista = useQuery({
    queryKey: ESTRATEGIAS_ELISAO_KEY,
    queryFn: async (): Promise<EstrategiaRow[]> => {
      const { data, error } = await supabase.from('estrategias_elisao').select('*').order('codigo');
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });

  const aoSucesso = (msg: string) => () => {
    queryClient.invalidateQueries({ queryKey: ESTRATEGIAS_ELISAO_KEY });
    toast.success(msg);
  };
  const aoFalhar = (prefixo: string) => (error: { code?: string; message: string }) =>
    toast.error(`${prefixo}: ${mensagemErro(error)}`);

  const criar = useMutation({
    mutationFn: async (payload: EstrategiaInsert) => {
      const { error } = await supabase.from('estrategias_elisao').insert(payload);
      if (error) throw error;
    },
    onSuccess: aoSucesso('Estratégia criada'),
    onError: aoFalhar('Erro ao criar estratégia'),
  });

  const atualizar = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: EstrategiaInsert }) => {
      const { error } = await supabase.from('estrategias_elisao').update(payload).eq('id', id);
      if (error) throw error;
    },
    onSuccess: aoSucesso('Estratégia atualizada'),
    onError: aoFalhar('Erro ao atualizar estratégia'),
  });

  const alternarAtivo = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await supabase.from('estrategias_elisao').update({ ativo }).eq('id', id);
      if (error) throw error;
      return ativo;
    },
    onSuccess: (ativo) => aoSucesso(ativo ? 'Estratégia ativada' : 'Estratégia desativada')(),
    onError: aoFalhar('Erro ao alterar status'),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('estrategias_elisao').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: aoSucesso('Estratégia excluída'),
    onError: aoFalhar('Erro ao excluir estratégia'),
  });

  return { lista, criar, atualizar, alternarAtivo, excluir };
}
