import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { IpWhitelistFormData } from '@/lib/ip-whitelist-schema';

export interface IpWhitelistRow {
  id: string;
  ip_address: string;
  cidr_range: string | null;
  description: string;
  is_active: boolean | null;
  created_at: string | null;
}

const QUERY_KEY = ['ip-whitelist'] as const;
const COLUNAS = 'id, ip_address, cidr_range, description, is_active, created_at';

/** A RLS barra UPDATE/DELETE sem erro (0 linhas): trata como falha para a UI. */
const SEM_LINHAS = 'Sem permissão ou registro inexistente: nada foi alterado.';

export function useIpWhitelist() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const invalidar = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  const lista = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<IpWhitelistRow[]> => {
      const { data, error } = await supabase
        .from('ip_whitelist')
        .select(COLUNAS)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((linha) => ({ ...linha, ip_address: String(linha.ip_address) }));
    },
  });

  const criar = useMutation({
    mutationFn: async (dados: IpWhitelistFormData) => {
      const { data, error } = await supabase
        .from('ip_whitelist')
        .insert({ ...dados, is_active: true, added_by: user?.id ?? null })
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error(SEM_LINHAS);
    },
    onSuccess: invalidar,
  });

  const alternar = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { data, error } = await supabase
        .from('ip_whitelist')
        .update({ is_active })
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error(SEM_LINHAS);
    },
    onSuccess: invalidar,
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('ip_whitelist')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error(SEM_LINHAS);
    },
    onSuccess: invalidar,
  });

  return { lista, criar, alternar, excluir };
}
