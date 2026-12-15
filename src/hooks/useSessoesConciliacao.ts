import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { STALE_TIMES } from '@/lib/queryClient';
import { exigirEmpresa } from '@/lib/escopoEmpresa';
import { bestEffort, mustSucceed } from '@/lib/supabase-write';
import { logger } from '@/lib/logger';
import {
  montarFechamentoSessao,
  montarNovaSessao,
  type NovaSessaoInput,
} from '@/lib/conciliacao/sessoes';

export const SESSOES_CONCILIACAO_KEY = 'sessoes-conciliacao';

export type SessaoConciliacao = Tables<'sessoes_conciliacao'>;

export interface SessaoConciliacaoView extends SessaoConciliacao {
  conta_rotulo: string | null;
  usuario_nome: string | null;
}

export type TransacaoDaSessaoRow = Pick<
  Tables<'transacoes_bancarias'>,
  | 'id'
  | 'data'
  | 'descricao'
  | 'valor'
  | 'tipo'
  | 'conciliada'
  | 'data_confirmacao'
  | 'compensacao_valor'
  | 'conciliacao_parcial'
>;

/**
 * Abre a sessão do lote. Efeito acessório: se falhar, a conciliação segue sem
 * sessão (devolve `null`) e a falha fica no log — nunca altera o resultado das
 * conciliações.
 */
export async function abrirSessaoConciliacao(input: NovaSessaoInput): Promise<string | null> {
  try {
    const criada = await mustSucceed(
      supabase.from('sessoes_conciliacao').insert(montarNovaSessao(input)).select('id').single(),
      'abrir sessão de conciliação'
    );
    return criada.id;
  } catch (erro) {
    logger.warn('[sessoes-conciliacao] não foi possível abrir a sessão', erro);
    return null;
  }
}

/** Fecha a sessão (só se ainda estiver `aberta`) com o total efetivamente persistido. */
export async function fecharSessaoConciliacao(
  sessaoId: string,
  params: { totalConciliados: number; falhou?: boolean }
): Promise<boolean> {
  try {
    return await bestEffort(
      supabase
        .from('sessoes_conciliacao')
        .update(montarFechamentoSessao(params))
        .eq('id', sessaoId)
        .eq('status', 'aberta'),
      'fechar sessão de conciliação'
    );
  } catch (erro) {
    logger.warn('[sessoes-conciliacao] não foi possível fechar a sessão', erro);
    return false;
  }
}

/**
 * Roda o lote dentro de uma sessão: abre antes, fecha depois com o total
 * devolvido por `totalDe` (ou `cancelada` se `executar` lançar, repropagando o
 * erro). `sessao: null` roda sem sessão. O resultado de `executar` não é tocado.
 */
export async function executarLoteComSessao<T>(params: {
  sessao: NovaSessaoInput | null;
  executar: () => Promise<T>;
  totalDe: (resultado: T) => number;
  aoFechar?: () => void;
}): Promise<T> {
  const sessaoId = params.sessao ? await abrirSessaoConciliacao(params.sessao) : null;
  let resultado: T;
  try {
    resultado = await params.executar();
  } catch (erro) {
    if (sessaoId) await fecharSessaoConciliacao(sessaoId, { totalConciliados: 0, falhou: true });
    throw erro;
  }
  if (sessaoId) {
    await fecharSessaoConciliacao(sessaoId, { totalConciliados: params.totalDe(resultado) });
    params.aoFechar?.();
  }
  return resultado;
}

function rotuloConta(c: {
  banco: string | null;
  agencia: string | null;
  conta: string | null;
}): string {
  return [c.banco, c.agencia && `Ag ${c.agencia}`, c.conta && `Cc ${c.conta}`]
    .filter(Boolean)
    .join(' · ');
}

export function useSessoesConciliacao(empresaId: string | null | undefined) {
  return useQuery({
    queryKey: [SESSOES_CONCILIACAO_KEY, 'lista', empresaId ?? null],
    enabled: !!empresaId,
    staleTime: STALE_TIMES.financial,
    queryFn: async (): Promise<SessaoConciliacaoView[]> => {
      const { data, error } = await supabase
        .from('sessoes_conciliacao')
        .select('*')
        .eq('empresa_id', exigirEmpresa(empresaId))
        .order('created_at', { ascending: false });
      if (error) throw error;
      const sessoes = data ?? [];

      const contaIds = [
        ...new Set(sessoes.map((s) => s.conta_bancaria_id).filter(Boolean)),
      ] as string[];
      const userIds = [...new Set(sessoes.map((s) => s.user_id).filter(Boolean))];

      const [contasRes, perfisRes] = await Promise.all([
        contaIds.length
          ? supabase.from('contas_bancarias').select('id, banco, agencia, conta').in('id', contaIds)
          : Promise.resolve({ data: [], error: null }),
        userIds.length
          ? supabase.from('profiles').select('id, full_name, email').in('id', userIds)
          : Promise.resolve({ data: [], error: null }),
      ]);
      // Nome da conta/usuário é enriquecimento: falha aqui não derruba a lista.
      if (contasRes.error) logger.warn('[sessoes-conciliacao] contas', contasRes.error);
      if (perfisRes.error) logger.warn('[sessoes-conciliacao] perfis', perfisRes.error);

      const contas = new Map((contasRes.data ?? []).map((c) => [c.id, rotuloConta(c)]));
      const perfis = new Map(
        (perfisRes.data ?? []).map((p) => [p.id, p.full_name || p.email || null])
      );

      return sessoes.map((s) => ({
        ...s,
        conta_rotulo: s.conta_bancaria_id ? (contas.get(s.conta_bancaria_id) ?? null) : null,
        usuario_nome: perfis.get(s.user_id) ?? null,
      }));
    },
  });
}

/**
 * Conciliações da sessão: transações conciliadas da conta bancária da sessão
 * cuja data cai no período dela (a tabela não tem vínculo direto por transação).
 */
export function useConciliadasDaSessao(
  sessao: SessaoConciliacao | null,
  empresaId: string | null | undefined
) {
  const contaId = sessao?.conta_bancaria_id ?? null;
  const inicio = sessao?.periodo_inicio ?? null;
  const fim = sessao?.periodo_fim ?? null;
  return useQuery({
    queryKey: [SESSOES_CONCILIACAO_KEY, 'conciliadas', empresaId ?? null, sessao?.id ?? null],
    enabled: !!empresaId && !!contaId && !!inicio && !!fim,
    staleTime: STALE_TIMES.financial,
    queryFn: async (): Promise<TransacaoDaSessaoRow[]> => {
      exigirEmpresa(empresaId);
      if (!contaId || !inicio || !fim) return [];
      const { data, error } = await supabase
        .from('transacoes_bancarias')
        .select(
          'id, data, descricao, valor, tipo, conciliada, data_confirmacao, compensacao_valor, conciliacao_parcial'
        )
        .eq('conta_bancaria_id', contaId)
        .eq('conciliada', true)
        .is('deleted_at', null)
        .gte('data', inicio)
        .lte('data', fim)
        .order('data', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}
