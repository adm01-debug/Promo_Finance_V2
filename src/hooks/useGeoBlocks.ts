import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/useAuth';

/**
 * Países bloqueados (`public.geo_blocks`, config global de segurança, sem
 * `empresa_id`). RLS: admin lê e escreve (policies "Admins can ... geo blocks");
 * manager só lê ("Managers can view geo blocks"). `country_code` é único.
 */
export type GeoBlock = Tables<'geo_blocks'>;

export type GeoBlockTipo = 'full' | 'login_only';

export const GEO_BLOCK_TIPOS: { value: GeoBlockTipo; label: string }[] = [
  { value: 'full', label: 'Total' },
  { value: 'login_only', label: 'Somente login' },
];

export interface GeoBlockInput {
  country_code: string;
  country_name: string;
  block_type: GeoBlockTipo;
  reason: string | null;
  expires_at: string | null;
  is_blocked: boolean;
}

const nomesPaises =
  typeof Intl !== 'undefined' && 'DisplayNames' in Intl
    ? new Intl.DisplayNames(['pt-BR'], { type: 'region' })
    : null;

// Códigos que o Intl nomeia mas não são países (região desconhecida, UE, ONU, zona do euro).
const NAO_PAISES = new Set(['ZZ', 'EU', 'UN', 'EZ']);

/** Nome do país em PT-BR a partir do código ISO 3166-1 alpha-2; null se não existir. */
export function nomePais(codigo: string): string | null {
  if (!/^[A-Z]{2}$/.test(codigo) || NAO_PAISES.has(codigo)) return null;
  try {
    const nome = nomesPaises?.of(codigo);
    return nome && nome !== codigo ? nome : null;
  } catch {
    return null;
  }
}

export const GEO_BLOCKS_KEY = ['geo-blocks'] as const;

function mensagemErro(error: { code?: string }, padrao: string): string {
  return error.code === '23505' ? 'Este país já está na lista de bloqueios' : padrao;
}

export function useGeoBlocks() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: GEO_BLOCKS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('geo_blocks')
        .select('*')
        .order('country_name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const invalidar = () => queryClient.invalidateQueries({ queryKey: GEO_BLOCKS_KEY });

  const criar = useMutation({
    mutationFn: async (input: GeoBlockInput) => {
      const { error } = await supabase
        .from('geo_blocks')
        .insert({ ...input, blocked_by: user?.id ?? null });
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar();
      toast.success('País bloqueado');
    },
    onError: (error: { code?: string }) => {
      toast.error(mensagemErro(error, 'Erro ao bloquear país'));
    },
  });

  const atualizar = useMutation({
    mutationFn: async ({ id, ...input }: GeoBlockInput & { id: string }) => {
      const { error } = await supabase.from('geo_blocks').update(input).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar();
      toast.success('Bloqueio atualizado');
    },
    onError: (error: { code?: string }) => {
      toast.error(mensagemErro(error, 'Erro ao atualizar bloqueio'));
    },
  });

  const remover = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('geo_blocks').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar();
      toast.success('Bloqueio removido');
    },
    onError: () => {
      toast.error('Erro ao remover bloqueio');
    },
  });

  return { ...query, criar, atualizar, remover };
}
