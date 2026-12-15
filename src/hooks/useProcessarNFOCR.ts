import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { Database } from '@/integrations/supabase/types';

/**
 * Linha de `notas_fiscais_ocr`. A migration 20261209160000_a7_colunas_inexistentes
 * dropou `xml_raw` e as 15 colunas do esquema antigo da NF; o conteúdo da nota
 * vive em `dados_extraidos` (ver `nfOcr.utils.ts`).
 */
export type NotaFiscalOCR = Database['public']['Tables']['notas_fiscais_ocr']['Row'];

export interface DadosExtraidosNF {
  cnpj_emissor?: string;
  razao_social_emissor?: string;
  cnpj_tomador?: string;
  razao_social_tomador?: string;
  numero_nf?: string;
  data_emissao?: string;
  valor_total?: number;
  descricao?: string;
  cfop?: string;
  impostos?: Record<string, number>;
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const result = r.result as string;
      resolve(result.split(',')[1] ?? '');
    };
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

/**
 * Mutation-only hook: sends a file to the OCR edge function and returns the
 * extracted data. Does NOT trigger any list query — safe to call from forms
 * that only need the upload capability.
 */
export function useProcessarNFMutation(empresaId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const base64 = await fileToBase64(file);
      const { data, error } = await supabase.functions.invoke('processar-nf-ocr', {
        body: {
          arquivo_base64: base64,
          arquivo_tipo: file.type,
          arquivo_nome: file.name,
          empresa_id: empresaId,
        },
      });
      if (error) throw error;
      return data as { success: boolean; id: string; dados_extraidos: DadosExtraidosNF };
    },
    onSuccess: () => {
      // A Edge Function grava em notas_fiscais_ocr (E-054).
      void queryClient.invalidateQueries({ queryKey: ['notas-fiscais-ocr'] });
      toast.success('Nota fiscal processada com sucesso');
    },
    onError: (e: Error) => toast.error(`Erro ao processar NF: ${e.message}`),
  });
}

/**
 * Legacy alias kept for backwards-compat. Returns ONLY the mutation so the
 * caller doesn't accidentally fire a query to a non-existent table.
 */
export function useProcessarNFOCR(empresaId?: string) {
  return { processar: useProcessarNFMutation(empresaId) };
}

/**
 * Lista as NFs processadas por OCR da empresa ativa (tabela `notas_fiscais_ocr`,
 * RLS por `empresa_acessivel`). Sem `empresaId` a query fica desligada, para não
 * listar nada de outra empresa.
 */
export function useListaNotasFiscaisOCR(empresaId?: string) {
  return useQuery({
    queryKey: ['notas-fiscais-ocr', empresaId],
    enabled: !!empresaId,
    staleTime: 30_000,
    queryFn: async (): Promise<NotaFiscalOCR[]> => {
      // `select('*')`: a lista nomeava 16 colunas que a migration A7 dropou, e
      // o PostgREST respondia 42703 — a tela de NF-OCR não abria. Sem o
      // `xml_raw` (que também saiu) não há mais coluna pesada a evitar.
      const { data, error } = await supabase
        .from('notas_fiscais_ocr')
        .select('*')
        .eq('empresa_id', empresaId as string)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });
}
