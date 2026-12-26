import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GestaoContratos } from '@/components/contratos/GestaoContratos';

const { criar, atualizar } = vi.hoisted(() => ({ criar: vi.fn(), atualizar: vi.fn() }));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ currentEmpresaId: 'emp-1' }) }));
vi.mock('@/hooks/useContratos', () => ({
  useContratos: () => ({
    data: [
      {
        id: 'ct-1',
        descricao: 'Aluguel do galpão',
        tipo: 'aluguel',
        status: 'ativo',
        data_inicio: '2026-01-01',
        data_fim: '2026-12-31',
        valor_mensal: 1500,
        valor_total: null,
        numero_contrato: null,
        renovacao_automatica: false,
      },
    ],
    isLoading: false,
  }),
  useCreateContrato: () => ({ mutate: criar, isPending: false }),
  useUpdateContrato: () => ({ mutate: atualizar, isPending: false }),
  useDeleteContrato: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe('GestaoContratos: cadastro e edição', () => {
  beforeEach(() => vi.clearAllMocks());

  it('cria o contrato com a empresa atual (a RLS recusa sem ela)', () => {
    render(<GestaoContratos />);
    fireEvent.click(screen.getByRole('button', { name: /Novo Contrato/ }));
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Limpeza' } });
    fireEvent.change(screen.getByLabelText('Data Início'), { target: { value: '2026-02-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar Contrato' }));

    expect(criar).toHaveBeenCalledTimes(1);
    expect(criar.mock.calls[0]![0]).toMatchObject({ empresa_id: 'emp-1', descricao: 'Limpeza' });
  });

  it('edita o contrato existente e permite limpar a data fim', () => {
    render(<GestaoContratos />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar contrato' }));
    expect((screen.getByLabelText('Descrição') as HTMLInputElement).value).toBe(
      'Aluguel do galpão'
    );
    fireEvent.change(screen.getByLabelText('Valor Mensal'), { target: { value: '1700' } });
    fireEvent.change(screen.getByLabelText('Data Fim'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar Alterações' }));

    expect(criar).not.toHaveBeenCalled();
    expect(atualizar.mock.calls[0]![0]).toMatchObject({
      id: 'ct-1',
      valor_mensal: 1700,
      data_fim: null,
    });
  });
});
