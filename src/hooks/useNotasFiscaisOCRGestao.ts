import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { AtualizacaoNF } from '@/components/tributario/dashboard/nf-ocr/nfOcr.utils';

interface AlvoNF {
  id: string;
  empresaId: string;
}

/**
 * Sem erro mas sem linha afetada = a RLS negou (UPDATE: admin/financeiro/operacional;
 * DELETE: só admin), então tratamos como falha em vez de mostrar sucesso falso.
 */
const SEM_PERMISSAO = 'Sem permissão para esta operação ou nota não encontrada';

/**
 * Corrige os campos principais de uma NF processada por OCR.
 *
 * `dados` e o jsonb `dados_extraidos` inteiro, ja mesclado por
 * `atualizacaoDaNota`: a migration A7 dropou as colunas por campo, e o payload
 * antigo (numero, serie, valor_icms, ...) nao tinha mais nenhuma coluna
 * existente — toda correcao de nota era descartada.
 */
export function useAtualizarNotaFiscalOCR() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, empresaId, dados }: AlvoNF & { dados: AtualizacaoNF }) => {
      const { data, error } = await supabase
        .from('notas_fiscais_ocr')
        .update(dados)
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error(SEM_PERMISSAO);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notas-fiscais-ocr'] });
      toast.success('Nota fiscal atualizada');
    },
    onError: (e: Error) => toast.error(`Erro ao atualizar NF: ${e.message}`),
  });
}

/** Exclui uma NF processada por OCR (RLS: somente admin). */
export function useExcluirNotaFiscalOCR() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, empresaId }: AlvoNF) => {
      const { data, error } = await supabase
        .from('notas_fiscais_ocr')
        .delete()
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error(SEM_PERMISSAO);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notas-fiscais-ocr'] });
      toast.success('Nota fiscal excluída');
    },
    onError: (e: Error) => toast.error(`Erro ao excluir NF: ${e.message}`),
  });
}
