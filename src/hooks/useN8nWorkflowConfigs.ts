import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

const TABELA = 'n8n_workflow_configs';
const CHAVE = ['n8n-workflow-configs'] as const;

export interface N8nWorkflowConfig {
  id: string;
  name: string;
  event_type: string;
  webhook_url: string;
  enabled: boolean;
  min_risk_score: number;
  max_risk_score: number;
  retry_count: number;
  timeout_ms: number;
  created_at: string;
  updated_at: string;
}

/** Campos que o formulário escreve; o resto tem default no banco. */
export interface N8nWorkflowConfigInput {
  name: string;
  event_type: string;
  webhook_url: string;
  enabled: boolean;
  min_risk_score: number;
  max_risk_score: number;
  retry_count: number;
  timeout_ms: number;
}

function mensagem(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  // RLS: a policy "Admins e managers gerenciam configs n8n" é a única da tabela.
  if (/row-level security|permission denied/i.test(msg)) {
    return 'Só admin ou manager pode gerenciar as automações n8n.';
  }
  return msg;
}

/**
 * CRUD das configurações que a edge function `n8n-dispatch` lê para rotear
 * eventos aos workflows do n8n. Sem linha cadastrada, o dispatcher não envia
 * nada — por isso a tabela precisa de tela.
 */
export function useN8nWorkflowConfigs() {
  const queryClient = useQueryClient();
  const invalidar = () => queryClient.invalidateQueries({ queryKey: CHAVE });

  const lista = useQuery({
    queryKey: CHAVE,
    queryFn: async (): Promise<N8nWorkflowConfig[]> => {
      const { data, error } = await supabase
        .from(TABELA)
        .select(
          'id, name, event_type, webhook_url, enabled, min_risk_score, max_risk_score, retry_count, timeout_ms, created_at, updated_at'
        )
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as N8nWorkflowConfig[];
    },
  });

  const criar = useMutation({
    mutationFn: async (input: N8nWorkflowConfigInput) => {
      const { error } = await supabase.from(TABELA).insert(input);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar();
      toast.success('Automação criada.');
    },
    onError: (err) => toast.error(mensagem(err)),
  });

  const atualizar = useMutation({
    mutationFn: async ({ id, ...input }: N8nWorkflowConfigInput & { id: string }) => {
      const { error } = await supabase
        .from(TABELA)
        .update({ ...input, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar();
      toast.success('Automação atualizada.');
    },
    onError: (err) => toast.error(mensagem(err)),
  });

  const alternar = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const { error } = await supabase
        .from(TABELA)
        .update({ enabled, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_dados, variaveis) => {
      invalidar();
      toast.success(variaveis.enabled ? 'Automação ativada.' : 'Automação pausada.');
    },
    onError: (err) => toast.error(mensagem(err)),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(TABELA).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidar();
      toast.success('Automação excluída.');
    },
    onError: (err) => toast.error(mensagem(err)),
  });

  return {
    configs: lista.data ?? [],
    carregando: lista.isLoading,
    erro: lista.isError ? mensagem(lista.error) : null,
    recarregar: lista.refetch,
    criar,
    atualizar,
    alternar,
    excluir,
  };
}
