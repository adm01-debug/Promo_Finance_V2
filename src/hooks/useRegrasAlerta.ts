import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';
import { useAuth } from '@/hooks/useAuth';
import { normalizeRole } from '@/hooks/AuthProvider';
import type {
  RegraAlerta,
  RegraAlertaPayload,
} from '@/components/admin/telemetry/regras-alerta/regraAlertaModel';

const REGRAS_KEY = 'regras-alerta';
const HISTORICO_KEY = 'alertas-enviados';
const LIMITE_HISTORICO = 200;

/** Erro de negócio com mensagem pronta para a UI (PT-BR). */
function erroDeEscrita(error: { code?: string; message: string }): Error {
  if (error.code === '23505') {
    return new Error(
      'Já existe uma regra com este tipo de alerta e canal. Edite a existente ou escolha outro canal.'
    );
  }
  if (error.code === '42501') {
    return new Error('Seu papel não tem permissão para esta ação nesta empresa.');
  }
  return new Error(error.message);
}

const SEM_LINHAS =
  'Nenhuma linha foi alterada: a regra não existe mais ou seu papel não permite esta ação.';

/**
 * Papéis brutos de `user_roles` — os mesmos que `has_role()` avalia nas
 * policies. O papel do AuthProvider é normalizado (manager→financeiro,
 * contador→financeiro) e não serve para espelhar a RLS.
 * Policies: INSERT/UPDATE = admin|manager|operator; DELETE = admin|manager.
 */
export function usePapeisAlerta() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const query = useQuery({
    queryKey: ['papeis-brutos-alerta', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role, is_active, expires_at')
        .eq('user_id', userId ?? '');
      if (error) throw new Error(error.message);
      const agora = Date.now();
      return (
        (data ?? [])
          .filter(
            (r) =>
              r.is_active !== false && (!r.expires_at || new Date(r.expires_at).getTime() > agora)
          )
          // Obrigatorio normalizar: user_roles ainda guarda rotulos legados
          // (manager/operator) que a etapa 022 so aposenta depois.
          .map((r) => normalizeRole(String(r.role)))
      );
    },
  });
  const papeis = (query.data ?? []).filter((p): p is NonNullable<typeof p> => p !== null);
  return {
    carregando: query.isLoading,
    podeLer: papeis.some((p) => ['admin', 'financeiro', 'operacional'].includes(p)),
    podeEscrever: papeis.some((p) => ['admin', 'financeiro', 'operacional'].includes(p)),
    podeExcluir: papeis.some((p) => ['admin', 'financeiro'].includes(p)),
  };
}

export function useRegrasAlerta() {
  const { currentEmpresaId } = useEmpresaScope();
  return useQuery<RegraAlerta[]>({
    queryKey: [REGRAS_KEY, currentEmpresaId ?? 'sem-empresa'],
    enabled: !!currentEmpresaId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('alert_configurations')
        .select('*')
        .eq('empresa_id', exigirEmpresa(currentEmpresaId))
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

export function useSalvarRegraAlerta() {
  const queryClient = useQueryClient();
  const { currentEmpresaId } = useEmpresaScope();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string | null; payload: RegraAlertaPayload }) => {
      const empresaId = exigirEmpresa(currentEmpresaId);
      if (id) {
        const { data, error } = await supabase
          .from('alert_configurations')
          .update(payload)
          .eq('id', id)
          .eq('empresa_id', empresaId)
          .select('id');
        if (error) throw erroDeEscrita(error);
        if (!data || data.length === 0) throw new Error(SEM_LINHAS);
        return;
      }
      const { data, error } = await supabase
        .from('alert_configurations')
        .insert({ ...payload, empresa_id: empresaId })
        .select('id');
      if (error) throw erroDeEscrita(error);
      if (!data || data.length === 0) throw new Error('A regra não foi criada.');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [REGRAS_KEY] }),
  });
}

export function useAlternarRegraAlerta() {
  const queryClient = useQueryClient();
  const { currentEmpresaId } = useEmpresaScope();
  return useMutation({
    mutationFn: async ({ id, ativa }: { id: string; ativa: boolean }) => {
      const { data, error } = await supabase
        .from('alert_configurations')
        .update({ is_enabled: ativa })
        .eq('id', id)
        .eq('empresa_id', exigirEmpresa(currentEmpresaId))
        .select('id');
      if (error) throw erroDeEscrita(error);
      if (!data || data.length === 0) throw new Error(SEM_LINHAS);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [REGRAS_KEY] }),
  });
}

export function useExcluirRegraAlerta() {
  const queryClient = useQueryClient();
  const { currentEmpresaId } = useEmpresaScope();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from('alert_configurations')
        .delete()
        .eq('id', id)
        .eq('empresa_id', exigirEmpresa(currentEmpresaId))
        .select('id');
      if (error) throw erroDeEscrita(error);
      if (!data || data.length === 0) throw new Error(SEM_LINHAS);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [REGRAS_KEY] }),
  });
}

export interface FiltrosHistorico {
  canal: string;
  status: string;
}

/**
 * Histórico de entregas (somente leitura). `alerts_sent` não tem `empresa_id`:
 * o escopo vem do alerta pai (`alerts.empresa_id`), por inner join; a RLS exige
 * admin/manager/operator e o vínculo do alerta com a empresa.
 */
export function useHistoricoEnvios(filtros: FiltrosHistorico, habilitado: boolean) {
  const { currentEmpresaId } = useEmpresaScope();
  return useQuery({
    queryKey: [HISTORICO_KEY, currentEmpresaId ?? 'sem-empresa', filtros.canal, filtros.status],
    enabled: !!currentEmpresaId && habilitado,
    queryFn: async () => {
      let consulta = supabase
        .from('alerts_sent')
        .select('*, alerts!inner(type, title, empresa_id)')
        .eq('alerts.empresa_id', exigirEmpresa(currentEmpresaId))
        .order('created_at', { ascending: false })
        .limit(LIMITE_HISTORICO);
      if (filtros.canal !== 'todos') consulta = consulta.eq('channel', filtros.canal);
      if (filtros.status !== 'todos') consulta = consulta.eq('status', filtros.status);
      const { data, error } = await consulta;
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}
