import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { supabase } from '@/integrations/supabase/client';
import { STALE_TIMES } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import { logger } from '@/lib/logger';
import {
  COLUNAS_BENEFICIO,
  normalizarBeneficio,
  type BeneficioFiscal,
  type BeneficioInput,
} from '@/lib/tributario/beneficios/beneficio-fiscal';

/**
 * CRUD do catálogo global `public.beneficios_fiscais`.
 *
 * RLS: SELECT para qualquer autenticado; ALL só para `has_role(uid, 'admin')`.
 * Escrita barrada por RLS volta com `error = null` e zero linhas, por isso toda
 * escrita pede `.select('id')` e falha se nada foi afetado.
 */
function exigirLinhaAfetada(data: Array<{ id: string }> | null, acao: string): void {
  if (!data?.length) {
    throw new Error(`Sem permissão para ${acao}: nenhum registro foi alterado.`);
  }
}

/** Traduz violações de constraint do Postgres em mensagem de negócio. */
export function mensagemErroBeneficio(error: { code?: string; message: string }): string {
  if (error.code === '23505') return 'Já existe um benefício fiscal com este código.';
  if (error.code === '23514') {
    return 'Os valores violam uma regra do catálogo (tipo válido, percentual de 0 a 100, vigência válida).';
  }
  if (error.code === '22P02') return 'Valor inválido (verifique a UF, as datas e os critérios).';
  return error.message;
}

function aoFalhar(acao: string) {
  return (error: Error) => {
    logger.error(`Erro ao ${acao} benefício fiscal:`, error);
    toast.error(error.message || `Erro ao ${acao} o benefício fiscal`);
  };
}

export function useBeneficiosFiscais() {
  return useQuery<BeneficioFiscal[]>({
    queryKey: queryKeys.beneficiosFiscais.list(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('beneficios_fiscais')
        .select(COLUNAS_BENEFICIO)
        .order('uf', { ascending: true, nullsFirst: false })
        .order('codigo', { ascending: true });
      if (error) throw error;
      return (data ?? []).map((linha) => normalizarBeneficio(linha));
    },
    staleTime: STALE_TIMES.config,
  });
}

/** Invalida o catálogo e as consultas rápidas (a edge function lê a mesma tabela). */
function useInvalidar() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.beneficiosFiscais.all() });
    void queryClient.invalidateQueries({ queryKey: ['consulta-tributaria'] });
  };
}

export function useCriarBeneficioFiscal() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (input: BeneficioInput) => {
      const { data, error } = await supabase
        .from('beneficios_fiscais')
        .insert([input])
        .select('id');
      if (error) throw new Error(mensagemErroBeneficio(error));
      exigirLinhaAfetada(data, 'criar o benefício');
    },
    onSuccess: () => {
      invalidar();
      toast.success('Benefício fiscal criado');
    },
    onError: aoFalhar('criar'),
  });
}

export function useAtualizarBeneficioFiscal() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<BeneficioInput> & { id: string }) => {
      const { data, error } = await supabase
        .from('beneficios_fiscais')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('id');
      if (error) throw new Error(mensagemErroBeneficio(error));
      exigirLinhaAfetada(data, 'alterar o benefício');
    },
    onSuccess: () => {
      invalidar();
      toast.success('Benefício fiscal atualizado');
    },
    onError: aoFalhar('atualizar'),
  });
}

export function useExcluirBeneficioFiscal() {
  const invalidar = useInvalidar();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('beneficios_fiscais')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw new Error(mensagemErroBeneficio(error));
      exigirLinhaAfetada(data, 'excluir o benefício');
    },
    onSuccess: () => {
      invalidar();
      toast.success('Benefício fiscal excluído');
    },
    onError: aoFalhar('excluir'),
  });
}
