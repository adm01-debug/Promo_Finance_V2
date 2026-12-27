import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const { criarContaPagar } = vi.hoisted(() => ({ criarContaPagar: vi.fn() }));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
vi.mock('@/contexts/useEmpresaScope', () => ({ useEmpresaScope: () => ({ ids: [] }) }));
vi.mock('../expert-actions/report-actions', () => ({}));
vi.mock('../expert-actions/query-actions', () => ({}));
vi.mock('../expert-actions/financial-actions', () => ({ criarContaPagar }));

import { useExpertActions } from '../useExpertActions';

describe('useExpertActions - motivo da recusa', () => {
  // O cliente do Supabase devolve o erro como objeto simples, não como Error.
  it.each([
    [{ code: 'P0001', message: 'Mês fechado' }, 'Mês fechado'],
    [{ code: '42501', message: 'rls' }, 'Você não tem permissão para gravar nesta empresa.'],
    [new Error('sem rede'), 'sem rede'],
    [null, 'Erro ao executar ação'],
  ])('%o', async (erro, esperado) => {
    criarContaPagar.mockRejectedValue(erro);
    const { result } = renderHook(() => useExpertActions());
    const r = await result.current.executeAction({ type: 'criar_conta_pagar' }, 'e1');
    expect(r).toEqual({ success: false, message: esperado });
  });
});
