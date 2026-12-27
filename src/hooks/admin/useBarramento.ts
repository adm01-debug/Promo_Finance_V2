/**
 * Barramento de eventos (kit promo-tarefas, RB-004) — leitura e operação.
 *
 * Por que existe: as 5 tabelas do barramento (`evento_destinos`, `outbox`,
 * `outbox_entregas`, `evento_inbox`, `evento_inbox_erros`) são service_role-only
 * e não têm policy para `authenticated` — a própria migration 20261214100000
 * deixou escrito que "painel de saúde da fila, se vier, entra com o
 * promo-acessos". Então nada aqui usa `supabase.from`: tudo passa pelas RPCs
 * `eventos_painel_*` de 20261214150000, que exigem `is_user_admin()` no banco.
 *
 * Medido em 09/12/2026 no banco oficial: 0 rotas, 0 eventos, 0 entregas. Esta é
 * a primeira porta de entrada do barramento no app.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Estados de uma entrega, iguais ao CHECK de `outbox_entregas.status`. */
export const STATUS_ENTREGA = ['pendente', 'erro', 'enviando', 'entregue', 'morto'] as const;
export type StatusEntrega = (typeof STATUS_ENTREGA)[number];

/** Teto de linhas que a RPC devolve (LEAST(..., 500) no banco). */
export const TETO_LINHAS = 500;

export interface ResumoBarramento {
  destinos_total: number;
  destinos_ativos: number;
  eventos_total: number;
  saida_pendente: number;
  saida_enviando: number;
  saida_entregue: number;
  saida_morta: number;
  atraso_minutos: number;
  ultima_entrega_em: string | null;
  entrada_total: number;
  entrada_processada: number;
  entrada_com_erro: number;
  medido_em: string;
}

export interface DestinoBarramento {
  nome: string;
  url: string;
  tipos: string[];
  /** NOME da variável de ambiente que guarda o segredo. Nunca o segredo. */
  segredo_env: string;
  ativo: boolean;
  max_tentativas: number;
  criado_em: string;
  pendentes: number;
  entregues: number;
  mortos: number;
  ultima_entrega_em: string | null;
  ultimo_erro: string | null;
}

export interface EntregaBarramento {
  evento_id: string;
  destino: string;
  status: StatusEntrega;
  tentativas: number;
  proxima_tentativa_em: string;
  reservado_em: string | null;
  entregue_em: string | null;
  ultimo_erro: string | null;
  tipo: string;
  origem: string | null;
  ocorrido_em: string;
}

export interface ErroEntrada {
  evento_id: string;
  tipo: string;
  erro: string;
  tentativas: number;
  primeiro_em: string;
  ultimo_em: string;
  resolvido_em: string | null;
  origem: string | null;
  recebido_em: string | null;
  processado_em: string | null;
}

export interface DestinoParaSalvar {
  nome: string;
  url: string;
  tipos: string[];
  segredo_env: string;
  ativo?: boolean;
  max_tentativas?: number;
}

export const BARRAMENTO = ['barramento'] as const;

export const CHAVES_BARRAMENTO = {
  resumo: ['barramento', 'resumo'] as const,
  destinos: ['barramento', 'destinos'] as const,
  fila: (status: StatusEntrega | 'todos') => ['barramento', 'fila', status] as const,
  entradaErros: (resolvidos: boolean) => ['barramento', 'entrada-erros', resolvidos] as const,
};

export function useBarramentoResumo() {
  return useQuery({
    queryKey: CHAVES_BARRAMENTO.resumo,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('eventos_painel_resumo');
      if (error) throw error;
      return data as unknown as ResumoBarramento;
    },
    staleTime: 30_000,
  });
}

export function useBarramentoDestinos() {
  return useQuery({
    queryKey: CHAVES_BARRAMENTO.destinos,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('eventos_painel_destinos');
      if (error) throw error;
      return (data ?? []) as DestinoBarramento[];
    },
    staleTime: 30_000,
  });
}

export function useBarramentoFila(status: StatusEntrega | 'todos', limite = 100) {
  return useQuery({
    queryKey: CHAVES_BARRAMENTO.fila(status),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('eventos_painel_fila', {
        p_status: status === 'todos' ? undefined : status,
        p_limite: Math.min(limite, TETO_LINHAS),
      });
      if (error) throw error;
      return (data ?? []) as EntregaBarramento[];
    },
    staleTime: 15_000,
  });
}

export function useBarramentoEntradaErros(resolvidos = false, limite = 100) {
  return useQuery({
    queryKey: CHAVES_BARRAMENTO.entradaErros(resolvidos),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('eventos_painel_entrada_erros', {
        p_resolvidos: resolvidos,
        p_limite: Math.min(limite, TETO_LINHAS),
      });
      if (error) throw error;
      return (data ?? []) as ErroEntrada[];
    },
    staleTime: 15_000,
  });
}

/** Invalida tudo do barramento: qualquer ação muda resumo, rotas e fila juntos. */
function useInvalidarBarramento() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: BARRAMENTO });
}

export function useReenfileirarEntrega() {
  const invalidar = useInvalidarBarramento();
  return useMutation({
    mutationFn: async ({ eventoId, destino }: { eventoId: string; destino: string }) => {
      const { data, error } = await supabase.rpc('eventos_painel_reenfileirar', {
        p_evento_id: eventoId,
        p_destino: destino,
      });
      if (error) throw error;
      return data as unknown as string;
    },
    onSuccess: invalidar,
  });
}

export function useReprocessarEntrada() {
  const invalidar = useInvalidarBarramento();
  return useMutation({
    mutationFn: async (eventoId: string) => {
      const { data, error } = await supabase.rpc('eventos_painel_reprocessar_entrada', {
        p_evento_id: eventoId,
      });
      if (error) throw error;
      return data === true;
    },
    onSuccess: invalidar,
  });
}

export function useSalvarDestino() {
  const invalidar = useInvalidarBarramento();
  return useMutation({
    mutationFn: async (d: DestinoParaSalvar) => {
      const { data, error } = await supabase.rpc('eventos_painel_destino_salvar', {
        p_nome: d.nome,
        p_url: d.url,
        p_tipos: d.tipos,
        p_segredo_env: d.segredo_env,
        p_ativo: d.ativo ?? true,
        p_max_tentativas: d.max_tentativas ?? 8,
      });
      if (error) throw error;
      return data as unknown as string;
    },
    onSuccess: invalidar,
  });
}

export function useAtivarDestino() {
  const invalidar = useInvalidarBarramento();
  return useMutation({
    mutationFn: async ({ nome, ativo }: { nome: string; ativo: boolean }) => {
      const { data, error } = await supabase.rpc('eventos_painel_destino_ativar', {
        p_nome: nome,
        p_ativo: ativo,
      });
      if (error) throw error;
      return data === true;
    },
    onSuccess: invalidar,
  });
}
