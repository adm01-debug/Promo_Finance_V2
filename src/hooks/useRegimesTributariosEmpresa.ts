// HOOK: histórico de regimes tributários e reduções CBS/IBS por empresa (tabela regimes_tributarios).
// Atenção: o trigger trg_sync_regime_empresa propaga INSERT/UPDATE (ativo) para empresas.regime_tributario.

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type {
  RegimePayload,
  RegimeTributarioRow,
} from '@/components/tributario/regime-tributario/regimeTributario.helpers';

const SEM_LINHAS =
  'Nenhuma linha foi alterada: a empresa não está acessível para o seu usuário ou o registro não existe mais.';

export function useRegimesTributariosEmpresa(empresaId?: string | null) {
  const queryClient = useQueryClient();
  const chaveLista = ['regimes-tributarios', empresaId] as const;
  const chaveEmpresa = ['empresa-regime-tributario', empresaId] as const;

  const lista = useQuery({
    queryKey: ['regimes-tributarios', empresaId],
    enabled: !!empresaId,
    queryFn: async (): Promise<RegimeTributarioRow[]> => {
      const { data, error } = await supabase
        .from('regimes_tributarios')
        .select('*')
        .eq('empresa_id', empresaId as string)
        .order('data_inicio', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  // Regime hoje gravado no cadastro da empresa. Falha de leitura não derruba a tela.
  const regimeAtual = useQuery({
    queryKey: chaveEmpresa,
    enabled: !!empresaId,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from('empresas')
        .select('regime_tributario')
        .eq('id', empresaId as string)
        .maybeSingle();
      if (error) return null;
      return data?.regime_tributario ?? null;
    },
  });

  const aoMudar = () => {
    queryClient.invalidateQueries({ queryKey: ['regimes-tributarios'] });
    queryClient.invalidateQueries({ queryKey: ['empresa-regime-tributario'] });
    queryClient.invalidateQueries({ queryKey: ['empresas'] });
  };

  const salvar = useMutation({
    mutationFn: async ({ id, payload }: { id?: string; payload: RegimePayload }) => {
      if (!empresaId) throw new Error('Selecione uma empresa.');
      if (id) {
        const { data, error } = await supabase
          .from('regimes_tributarios')
          .update(payload)
          .eq('id', id)
          .eq('empresa_id', empresaId)
          .select('id');
        if (error) throw error;
        if (!data || data.length === 0) throw new Error(SEM_LINHAS);
        return data[0];
      }
      const { data, error } = await supabase
        .from('regimes_tributarios')
        .insert({ ...payload, empresa_id: empresaId })
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error(SEM_LINHAS);
      return data[0];
    },
    onSuccess: () => {
      aoMudar();
      toast.success('Regime tributário salvo');
    },
    onError: (error: Error) => {
      toast.error('Erro ao salvar regime tributário: ' + error.message);
    },
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      if (!empresaId) throw new Error('Selecione uma empresa.');
      const { data, error } = await supabase
        .from('regimes_tributarios')
        .delete()
        .eq('id', id)
        .eq('empresa_id', empresaId)
        .select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new Error(SEM_LINHAS);
    },
    onSuccess: () => {
      aoMudar();
      toast.success('Registro de regime excluído');
    },
    onError: (error: Error) => {
      toast.error('Erro ao excluir regime tributário: ' + error.message);
    },
  });

  return { lista, regimeAtual, salvar, excluir };
}
