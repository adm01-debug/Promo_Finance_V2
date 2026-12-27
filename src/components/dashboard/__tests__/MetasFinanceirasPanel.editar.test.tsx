import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MetasFinanceirasPanel } from '@/components/dashboard/MetasFinanceirasPanel';

const { criar, atualizar } = vi.hoisted(() => ({ criar: vi.fn(), atualizar: vi.fn() }));

vi.mock('@/hooks/useRealizadoMetas', () => ({
  useRealizadoMetas: () => ({ data: null, isLoading: false }),
}));
vi.mock('@/hooks/useMetasFinanceiras', () => ({
  useMetasFinanceiras: () => ({
    data: [
      { id: 'm-1', titulo: 'Receita julho', tipo: 'receita', valor_meta: 1000, mes: 7, ano: 2026 },
    ],
    isLoading: false,
  }),
  useCreateMeta: () => ({ mutate: criar, isPending: false }),
  useUpdateMeta: () => ({ mutate: atualizar, isPending: false }),
  useDeleteMeta: () => ({ mutate: vi.fn(), isPending: false }),
  useHistoricoScoreSaude: () => ({ data: [] }),
  useRecomendacoesIA: () => ({ data: [] }),
}));

describe('MetasFinanceirasPanel: editar meta', () => {
  beforeEach(() => vi.clearAllMocks());

  it('abre preenchido e grava a alteração sem criar outra meta', () => {
    render(<MetasFinanceirasPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar meta' }));
    expect((screen.getByLabelText('Título') as HTMLInputElement).value).toBe('Receita julho');
    fireEvent.change(screen.getByLabelText('Valor Alvo'), { target: { value: '2500' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/ }));

    expect(criar).not.toHaveBeenCalled();
    expect(atualizar.mock.calls[0]![0]).toEqual({
      id: 'm-1',
      titulo: 'Receita julho',
      tipo: 'receita',
      valor_meta: 2500,
      mes: 7,
    });
  });
});
