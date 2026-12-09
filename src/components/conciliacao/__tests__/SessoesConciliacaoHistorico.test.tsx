import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { listaMock, conciliadasMock, desfazerMock } = vi.hoisted(() => ({
  listaMock: vi.fn(),
  conciliadasMock: vi.fn(),
  desfazerMock: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ currentEmpresaId: 'emp-1' }) }));
vi.mock('@/hooks/useSessoesConciliacao', () => ({
  useSessoesConciliacao: listaMock,
  useConciliadasDaSessao: conciliadasMock,
}));
vi.mock('@/hooks/useConciliacao', () => ({
  useConciliacao: () => ({ desfazerConciliacao: { mutateAsync: desfazerMock, isPending: false } }),
}));

import { SessoesConciliacaoHistorico } from '../SessoesConciliacaoHistorico';

const sessao = {
  id: 's1',
  status: 'finalizada',
  user_id: 'u1',
  created_at: '2026-07-28T19:09:01Z',
  empresa_id: 'emp-1',
  periodo_inicio: '2026-06-28',
  periodo_fim: '2026-07-03',
  conta_bancaria_id: 'cb-1',
  total_conciliados: 2,
  conta_rotulo: 'Sicoob · Ag 1 · Cc 2',
  usuario_nome: 'Maria Souza',
};

describe('SessoesConciliacaoHistorico', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    desfazerMock.mockResolvedValue(undefined);
    conciliadasMock.mockReturnValue({
      data: [
        {
          id: 't1',
          data: '2026-07-01',
          descricao: 'PIX FORNECEDOR',
          valor: -150,
          tipo: 'debito',
          conciliada: true,
          data_confirmacao: null,
          compensacao_valor: null,
          conciliacao_parcial: false,
        },
      ],
      isLoading: false,
      error: null,
    });
  });

  it('mostra estado vazio', () => {
    listaMock.mockReturnValue({ data: [], isLoading: false, error: null });
    render(<SessoesConciliacaoHistorico />);
    expect(screen.getByText('Nenhuma sessão de conciliação registrada')).toBeInTheDocument();
  });

  it('lista a sessão com conta, usuário, status e total', () => {
    listaMock.mockReturnValue({ data: [sessao], isLoading: false, error: null });
    render(<SessoesConciliacaoHistorico />);
    expect(screen.getByText('Sicoob · Ag 1 · Cc 2')).toBeInTheDocument();
    expect(screen.getByText('Maria Souza')).toBeInTheDocument();
    expect(screen.getByText('Finalizada')).toBeInTheDocument();
    expect(screen.getByText('2 conciliadas')).toBeInTheDocument();
  });

  it('abre o detalhe e só desfaz após confirmação', async () => {
    listaMock.mockReturnValue({ data: [sessao], isLoading: false, error: null });
    const user = userEvent.setup();
    render(<SessoesConciliacaoHistorico />);

    await user.click(screen.getByRole('button', { name: /Sicoob/ }));
    expect(await screen.findByText('PIX FORNECEDOR')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Desfazer$/ }));
    expect(desfazerMock).not.toHaveBeenCalled();

    await user.click(await screen.findByRole('button', { name: 'Desfazer conciliação' }));
    await waitFor(() => expect(desfazerMock).toHaveBeenCalledWith('t1'));
  });
});
