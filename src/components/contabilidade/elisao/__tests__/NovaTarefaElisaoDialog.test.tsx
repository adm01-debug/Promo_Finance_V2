import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NovaTarefaElisaoDialog } from '../NovaTarefaElisaoDialog';

const { mockInsert } = vi.hoisted(() => ({ mockInsert: vi.fn() }));

vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: {
    from: () => ({ insert: mockInsert }),
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const renderDialog = (onOpenChange = vi.fn()) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NovaTarefaElisaoDialog open onOpenChange={onOpenChange} empresaId="emp-1" />
    </QueryClientProvider>
  );
};

describe('NovaTarefaElisaoDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockResolvedValue({ error: null });
  });

  it('mantém o botão desabilitado sem título', () => {
    renderDialog();
    expect(screen.getByRole('button', { name: /criar tarefa/i })).toBeDisabled();
  });

  it('cria a tarefa com checklist padrão', async () => {
    const onOpenChange = vi.fn();
    renderDialog(onOpenChange);

    await userEvent.type(screen.getByLabelText(/título/i), 'Recuperar ICMS-ST');
    await userEvent.type(screen.getByLabelText(/valor envolvido/i), '2500');
    await userEvent.click(screen.getByRole('button', { name: /criar tarefa/i }));

    await waitFor(() => expect(mockInsert).toHaveBeenCalledTimes(1));
    const payload = mockInsert.mock.calls[0][0];
    expect(payload).toMatchObject({
      empresa_id: 'emp-1',
      titulo: 'Recuperar ICMS-ST',
      status: 'pendente',
      valor_envolvido: 2500,
    });
    expect(Array.isArray(payload.checklist)).toBe(true);
    expect(payload.checklist.length).toBeGreaterThan(0);
    expect(payload.checklist[0]).toMatchObject({ done: false });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('não fecha e mantém o formulário quando o insert falha', async () => {
    mockInsert.mockResolvedValue({ error: new Error('rls negou') });
    const onOpenChange = vi.fn();
    renderDialog(onOpenChange);

    await userEvent.type(screen.getByLabelText(/título/i), 'Tarefa X');
    await userEvent.click(screen.getByRole('button', { name: /criar tarefa/i }));

    await waitFor(() => expect(mockInsert).toHaveBeenCalled());
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
