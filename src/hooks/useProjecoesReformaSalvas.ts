// HOOK: PROJEÇÕES DA REFORMA TRIBUTÁRIA SALVAS
// CRUD de projecoes_reforma por empresa (RLS: empresa_acessivel, policy ALL).

import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import type { ParametrosProjecao } from '@/lib/tributario/projecao-reforma';
import {
  agruparProjecoes,
  montarLinhasProjecao,
  parametrosProjecaoSchema,
  rotuloProjecaoSchema,
  type ProjecaoSalva,
} from '@/lib/tributario/projecao-reforma-salva';

const CHAVE = 'projecoes-reforma';

export function useProjecoesReformaSalvas(empresaId: string | null | undefined) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [CHAVE, empresaId],
    enabled: !!empresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('projecoes_reforma')
        .select('*')
        .eq('empresa_id', exigirEmpresa(empresaId))
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const projecoes = useMemo(() => agruparProjecoes(query.data ?? []), [query.data]);

  const salvar = useMutation({
    mutationFn: async (input: { rotulo: string; params: ParametrosProjecao }) => {
      const rotulo = rotuloProjecaoSchema.parse(input.rotulo);
      const params = parametrosProjecaoSchema.parse(input.params);
      const linhas = montarLinhasProjecao(
        exigirEmpresa(empresaId),
        rotulo,
        params,
        crypto.randomUUID()
      );
      const { data, error } = await supabase.from('projecoes_reforma').insert(linhas).select('id');
      if (error) throw error;
      if ((data?.length ?? 0) !== linhas.length) {
        throw new Error('A projeção não foi gravada por completo (permissão negada pela empresa).');
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [CHAVE] }),
  });

  const excluir = useMutation({
    mutationFn: async (projecao: ProjecaoSalva) => {
      const { data, error } = await supabase
        .from('projecoes_reforma')
        .delete()
        .eq('empresa_id', exigirEmpresa(empresaId))
        .in(
          'id',
          projecao.anos.map((a) => a.id)
        )
        .select('id');
      if (error) throw error;
      // A RLS nega DELETE sem erro (0 linhas): trata como falha para não mentir na UI.
      if (!data || data.length === 0) {
        throw new Error('Nada foi excluído: sem permissão ou a projeção já foi removida.');
      }
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [CHAVE] }),
  });

  return { ...query, projecoes, salvar, excluir };
}
