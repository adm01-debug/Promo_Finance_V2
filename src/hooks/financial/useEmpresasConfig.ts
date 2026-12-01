import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { supabaseDyn } from '@/lib/supabase-dynamic';
import { STALE_TIMES } from '@/lib/queryClient';
import { queryKeys } from '@/lib/query-keys';
import type {
  CentroCusto,
  ContaBancaria,
  ContaBancariaComRegras,
  Empresa,
  RegraRoteamento,
} from './types';
import { env } from '@/config/env';

export function useEmpresas() {
  return useQuery({
    // `full`: o prefetch do boot grava só a projeção mínima em
    // `queryKeys.empresas.min()`; dividir a chave impede que estas telas
    // recebam objetos sem campos (E-046).
    queryKey: queryKeys.empresas.full(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('empresas')
        .select('*')
        .eq('ativo', true)
        .order('razao_social');
      if (error) throw error;
      return data as Empresa[];
    },
    staleTime: STALE_TIMES.static,
  });
}

/** Centros de custo ativos por nome — compartilhado com o prefetch do boot. */
export async function buscarCentrosCusto(empresaId?: string): Promise<CentroCusto[]> {
  let query = supabase.from('centros_custo').select('*').eq('ativo', true).order('nome');

  if (empresaId && empresaId !== 'all') {
    query = query.eq('empresa_id', empresaId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data as CentroCusto[];
}

export function useCentrosCusto(empresaId?: string) {
  return useQuery({
    queryKey: queryKeys.centrosCusto.list(empresaId),
    queryFn: () => buscarCentrosCusto(empresaId),
    staleTime: STALE_TIMES.static,
  });
}

/** Contas bancárias ativas com empresa e regras — compartilhado com o prefetch do boot. */
export async function buscarContasBancarias(empresaId?: string): Promise<ContaBancariaComRegras[]> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error('Não autenticado');

  const queryParams = new URLSearchParams({
    select: '*,empresas:empresa_id(razao_social,nome_fantasia)',
    ativo: 'eq.true',
    order: 'banco',
  });

  if (empresaId && empresaId !== 'all') {
    queryParams.append('empresa_id', `eq.${empresaId}`);
  }

  const projectId = env.SUPABASE_PROJECT_ID;
  const response = await fetch(
    `https://${projectId}.supabase.co/rest/v1/contas_bancarias?${queryParams}`,
    {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        apikey: env.SUPABASE_PUBLISHABLE_KEY,
      },
    }
  );

  if (!response.ok) throw new Error('Erro ao buscar contas bancárias');
  const data = await response.json();

  const { data: rules, error: erroRules } = await supabaseDyn
    .from<RegraRoteamento>('regras_roteamento_financeiro')
    .select('*')
    .eq('ativo', true);
  if (erroRules) throw erroRules;

  return ((data || []) as ContaBancaria[]).map((conta) => ({
    ...conta,
    regras: (rules || []).filter((r) => r.conta_bancaria_id === conta.id),
  })) as ContaBancariaComRegras[];
}

export function useContasBancarias(empresaId?: string, opcoes: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.contasBancarias.list(empresaId),
    enabled: opcoes.enabled ?? true,
    queryFn: () => buscarContasBancarias(empresaId),
    staleTime: STALE_TIMES.config,
  });
}
