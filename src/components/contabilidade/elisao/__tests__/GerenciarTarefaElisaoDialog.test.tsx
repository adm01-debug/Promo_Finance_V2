import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GerenciarTarefaElisaoDialog } from '../GerenciarTarefaElisaoDialog';
import type { TarefaElisao } from '../ElisaoFiscalTab.types';

const { mockUpdate, mockEq } = vi.hoisted(() => ({
  mockUpdate: vi.fn(),
  mockEq: vi.fn(),
}));

vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: {
    from: () => ({ update: mockUpdate }),
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const tarefa: TarefaElisao = {
  id: 'tar-1',
  titulo: 'Recuperar crédito',
  status: 'pendente',
  prazo: '2026-12-31',
  checklist: [
    { texto: 'Levantar notas', done: false },
    { texto: 'Protocolar', done: true },
  ],
};

const renderDialog = (onOpenChange = vi.fn()) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GerenciarTarefaElisaoDialog tarefa={tarefa} empresaId="emp-1" onOpenChange={onOpenChange} />
    </QueryClientProvider>
  );
};

describe('GerenciarTarefaElisaoDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdate.mockReturnValue({ eq: mockEq });
    mockEq.mockResolvedValue({ error: null });
  });

  it('mostra o progresso real do checklist', () => {
    renderDialog();
    expect(screen.getByText('1/2')).toBeInTheDocument();
  });

  it('alterna um item e salva o checklist atualizado', async () => {
    renderDialog();

    await userEvent.click(
      screen.getByRole('button', { name: /marcar "levantar notas" como conclu/i })
    );
    expect(screen.getByText('2/2')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /salvar/i }));

    await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1));
    const payload = mockUpdate.mock.calls[0][0];
    expect(payload.checklist).toEqual([
      { texto: 'Levantar notas', done: true },
      { texto: 'Protocolar', done: true },
    ]);
    expect(mockEq).toHaveBeenCalledWith('id', 'tar-1');
  });

  it('inclui um novo item no checklist', async () => {
    renderDialog();
    await userEvent.type(screen.getByLabelText(/novo item do checklist/i), 'Emitir guia');
    await userEvent.click(screen.getByRole('button', { name: /incluir/i }));

    expect(screen.getByText('Emitir guia')).toBeInTheDocument();
    expect(screen.getByText('1/3')).toBeInTheDocument();
  });
});
