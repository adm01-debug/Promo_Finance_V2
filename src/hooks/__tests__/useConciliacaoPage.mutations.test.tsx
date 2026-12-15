import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { wrapper } from './use-conciliacao-test-utils';
import { mocks, resetConciliacaoPageMocks } from './useConciliacaoPage.test-harness';
import { useConciliacaoPage } from '../useConciliacaoPage';

beforeEach(resetConciliacaoPageMocks);

function linha(id: string, tipo: 'receita' | 'despesa', conciliada = false, valor = 10) {
  return { id, data: '2025-01-01', descricao: id, valor, tipo, conciliada };
}

async function mountWithRows(rows: ReturnType<typeof linha>[]) {
  mocks.supabase.selectResp.transacoes_bancarias = { data: rows, error: null };
  const hook = renderHook(() => useConciliacaoPage(), { wrapper });
  act(() => hook.result.current.setSelectedBanco('bank-1'));
  await waitFor(() => expect(hook.result.current.transacoes).toHaveLength(rows.length));
  return hook;
}

/** Simula a releitura pós-invalidação: o servidor é a fonte, o cliente não reescreve o cache. */
function servidorResponde(rows: ReturnType<typeof linha>[]) {
  mocks.supabase.selectResp.transacoes_bancarias = { data: rows, error: null };
}

describe('useConciliacaoPage — confirmação e conciliação manual', () => {
  it('persiste conta a pagar e só então exibe o estado que o servidor gravou', async () => {
    vi.mocked(mocks.mutations.confirmarConciliacao.mutateAsync).mockImplementation(async () => {
      servidorResponde([linha('tx-a', 'despesa', true)]);
    });
    const { result } = await mountWithRows([linha('tx-a', 'despesa')]);
    await act(async () => result.current.handleConfirmarMatch('tx-a', 'lanc-99', 'pagar'));
    expect(mocks.mutations.confirmarConciliacao.mutateAsync).toHaveBeenCalledWith({
      transacaoId: 'tx-a',
      contaPagarId: 'lanc-99',
      contaReceberId: undefined,
    });
    // Etapa 163: a lista é relida do servidor (a invalidação de ['conciliacao'] da
    // etapa 162 dispara o refetch); o cliente não reescreve o cache.
    await waitFor(() => expect(result.current.transacoesQuery.isFetching).toBe(false));
    const { data } = await result.current.transacoesQuery.refetch();
    expect(data?.[0].conciliada).toBe(true);
  });

  it('etapa 163: o cliente NÃO reescreve a lista quando o servidor não confirmou na releitura', async () => {
    // Servidor "grava" mas a releitura já traz o valor autoritativo (desconciliado por
    // conciliação revertida em outra sessão). O cliente não pode maquiar com o que achou.
    vi.mocked(mocks.mutations.confirmarConciliacao.mutateAsync).mockResolvedValue(undefined);
    const { result } = await mountWithRows([linha('tx-a2', 'despesa')]);
    await act(async () => result.current.handleConfirmarMatch('tx-a2', 'lanc-99', 'pagar'));
    expect(result.current.transacoes[0].conciliada).toBe(false);
  });

  it('fluxo manual: o diálogo já persistiu — handleManualSuccess NÃO confirma de novo, só atualiza o estado', async () => {
    const { result } = await mountWithRows([linha('tx-b', 'receita')]);
    await act(async () => result.current.handleManualSuccess('tx-b', 'lanc-r', 'receber'));
    expect(mocks.mutations.confirmarConciliacao.mutateAsync).not.toHaveBeenCalled();
    // Etapa 163: sem reescrita de cache — a lista exibida continua a do servidor.
    expect(result.current.transacoes[0].conciliada).toBe(false);
  });

  it('preserva estado não conciliado após rejeição da mutation', async () => {
    vi.mocked(mocks.mutations.confirmarConciliacao.mutateAsync).mockRejectedValue(
      new Error('rpc failed')
    );
    const { result } = await mountWithRows([linha('tx-fail', 'despesa')]);
    await act(async () => result.current.handleConfirmarMatch('tx-fail', 'lanc-x', 'pagar'));
    expect(result.current.transacoes[0].conciliada).toBe(false);
  });
});

describe('useConciliacaoPage — desfazer e ignorar', () => {
  it('desfaz a conciliação somente depois da mutation bem-sucedida', async () => {
    vi.mocked(mocks.mutations.desfazerConciliacao.mutateAsync).mockImplementation(async () => {
      servidorResponde([linha('tx-c', 'receita', false, 40)]);
    });
    const { result } = await mountWithRows([linha('tx-c', 'receita', true, 40)]);
    await act(async () => result.current.handleDesfazerConciliacao('tx-c'));
    expect(mocks.mutations.desfazerConciliacao.mutateAsync).toHaveBeenCalledWith('tx-c');
    // Etapa 163: o cliente não reescreve o cache; a releitura (etapa 162) traz o estado.
    const { data } = await result.current.transacoesQuery.refetch();
    expect(data?.[0].conciliada).toBe(false);
  });

  it('preserva conciliação se o desfazer falhar', async () => {
    vi.mocked(mocks.mutations.desfazerConciliacao.mutateAsync).mockRejectedValue(
      new Error('rpc down')
    );
    const { result } = await mountWithRows([linha('tx-d', 'receita', true, 50)]);
    await act(async () => result.current.handleDesfazerConciliacao('tx-d'));
    expect(result.current.transacoes[0].conciliada).toBe(true);
  });

  it('handleIgnorar só abre a confirmação — não persiste antes da confirmação (E-022)', async () => {
    const { result } = await mountWithRows([linha('tx-g', 'despesa', false, 80)]);
    act(() => result.current.handleIgnorar('tx-g'));
    expect(result.current.ignorarDialogOpen).toBe(true);
    expect(mocks.supabase.updates.transacoes_bancarias ?? []).toHaveLength(0);
    expect(result.current.transacoes).toHaveLength(1);
  });

  it('mantém a transação visível quando ignorar não persistir', async () => {
    mocks.supabase.updateResp.transacoes_bancarias = {
      data: null,
      error: { message: 'permission denied' },
    };
    const { result } = await mountWithRows([linha('tx-e', 'despesa', false, 60)]);
    act(() => result.current.handleIgnorar('tx-e'));
    await act(async () => result.current.confirmarIgnorar());
    expect(mocks.toasts.error).toHaveBeenCalledWith('Erro ao ignorar transação');
    expect(result.current.transacoes).toHaveLength(1);
    expect(result.current.ignorarDialogOpen).toBe(false);
  });

  it('remove apenas a transação cuja ação ignorar foi confirmada e persistida', async () => {
    const { result } = await mountWithRows([linha('tx-f', 'despesa', false, 70)]);
    act(() => result.current.handleIgnorar('tx-f'));
    await act(async () => result.current.confirmarIgnorar());
    expect(mocks.supabase.updates.transacoes_bancarias?.[0]).toMatchObject({
      payload: { conciliada: true, compensacao_motivo: 'Ignorado pelo usuário' },
      filters: { id: 'tx-f' },
    });
    await waitFor(() => expect(result.current.transacoes).toHaveLength(0));
    expect(result.current.ignorarDialogOpen).toBe(false);
  });
});
