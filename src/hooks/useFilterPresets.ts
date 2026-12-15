import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { valorPostgrest } from '@/lib/postgrest-filtros';

export interface FilterPreset {
  id: string;
  name: string;
  entity_type: string;
  filters: unknown;
  empresa_id?: string;
  is_default: boolean;
  created_at: string;
}

export function useFilterPresets(entityType: string, empresaId?: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: presets = [], isLoading } = useQuery({
    queryKey: ['filter-presets', entityType, empresaId],
    queryFn: async () => {
      if (!user) return [];

      let query = supabase
        .from('user_filter_presets')
        .select('*')
        .eq('user_id', user.id)
        .eq('entity_type', entityType)
        .order('created_at', { ascending: false });

      if (empresaId && empresaId !== 'todas' && empresaId !== 'all' && empresaId !== 'default') {
        query = query.or(`empresa_id.eq.${valorPostgrest(empresaId)},empresa_id.is.null`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as FilterPreset[];
    },
    enabled: !!user,
  });

  const savePreset = useMutation({
    mutationFn: async ({
      name,
      filters,
      isDefault,
    }: {
      name: string;
      filters: unknown;
      isDefault?: boolean;
    }) => {
      if (!user) throw new Error('User not authenticated');

      const { data, error } = await supabase
        .from('user_filter_presets')
        .insert([
          {
            user_id: user.id,
            entity_type: entityType,
            name,
            filters: (filters ?? {}) as NonNullable<Json>,
            // 'todas'/'all'/'default' = sem empresa selecionada → preset global (null).
            empresa_id:
              empresaId && !['todas', 'all', 'default'].includes(empresaId) ? empresaId : null,
            is_default: !!isDefault,
          },
        ])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['filter-presets', entityType] });
      toast.success('Preset de filtros salvo com sucesso!');
    },
    onError: (error) => {
      toast.error('Erro ao salvar preset: ' + error.message);
    },
  });

  const deletePreset = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('user_filter_presets').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['filter-presets', entityType] });
      toast.success('Preset removido.');
    },
  });

  return {
    presets,
    isLoading,
    savePreset,
    deletePreset,
  };
}
