/**
 * Valores dos campos customizados por registro (`custom_field_values`).
 *
 * As definições (`custom_field_definitions`) já tinham CRUD completo em
 * `useCustomFields.ts` + `/admin/campos-customizados`, mas nada no projeto
 * lia ou gravava o VALOR preenchido em cada registro — o campo definido pelo
 * admin nunca chegava à tela do cliente/fornecedor/conta. Este hook fecha o
 * fluxo: lê os valores de um registro e grava em lote.
 *
 * O banco tem `UNIQUE (definition_id, entity_id)`, então a gravação é um
 * upsert com `onConflict` nesse par — reenviar o mesmo formulário atualiza em
 * vez de duplicar. RLS de `custom_field_values` já escopa por empresa através
 * da definição, portanto não há filtro de empresa aqui.
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { EntityType } from '@/hooks/useCustomFields';

export interface CustomFieldValue {
  id: string;
  definition_id: string;
  entity_id: string;
  field_value: string | null;
}

/** Valores já gravados para um registro, indexados por `definition_id`. */
export function useCustomFieldValues(entityType: EntityType, entityId?: string) {
  return useQuery({
    queryKey: ['custom-field-values', entityType, entityId],
    queryFn: async () => {
      if (!entityId) return {} as Record<string, string>;
      const { data, error } = await supabase
        .from('custom_field_values')
        .select('id, definition_id, entity_id, field_value')
        .eq('entity_id', entityId);

      if (error) throw error;

      const porDefinicao: Record<string, string> = {};
      for (const linha of (data ?? []) as CustomFieldValue[]) {
        if (linha.definition_id) porDefinicao[linha.definition_id] = linha.field_value ?? '';
      }
      return porDefinicao;
    },
    enabled: !!entityId,
  });
}

export interface SalvarValoresPayload {
  entityType: EntityType;
  entityId: string;
  /** `definition_id` -> valor digitado. Valor vazio grava string vazia. */
  valores: Record<string, string>;
}

export function useSaveCustomFieldValues() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ entityId, valores }: SalvarValoresPayload) => {
      const linhas = Object.entries(valores).map(([definition_id, field_value]) => ({
        definition_id,
        entity_id: entityId,
        field_value,
        updated_at: new Date().toISOString(),
      }));
      if (linhas.length === 0) return;

      const { error } = await supabase
        .from('custom_field_values')
        .upsert(linhas as never, { onConflict: 'definition_id,entity_id' });
      if (error) throw error;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({
        queryKey: ['custom-field-values', variables.entityType, variables.entityId],
      });
      toast.success('Campos customizados salvos');
    },
    onError: (erro: unknown) => {
      toast.error(
        erro instanceof Error ? erro.message : 'Não foi possível salvar os campos customizados'
      );
    },
  });
}
