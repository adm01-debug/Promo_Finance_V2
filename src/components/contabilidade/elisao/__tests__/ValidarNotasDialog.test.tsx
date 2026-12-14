import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ValidarNotasDialog } from '../ValidarNotasDialog';
import type { AuditoriaLogElisao } from '../ElisaoFiscalTab.types';

const { mockUpdate, mockEq } = vi.hoisted(() => ({
  mockUpdate: vi.fn(),
  mockEq: vi.fn(),
}));

vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: { from: () => ({ update: mockUpdate }) },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const logs: AuditoriaLogElisao[] = [
  {
    id: 'log-1',
    nota_fiscal_id: 'nota-aaaa1111',
    created_at: '2026-11-26T10:00:00Z',
    ncm: '8517.62.00',
    valor_credito_calculado: 1500,
    status_aprovacao: 'pendente',
  },
  {
    id: 'log-2',
    nota_fiscal_id: 'nota-bbbb2222',
    created_at: '2026-11-27T10:00:00Z',
    ncm: '8517.62.00',
    valor_credito_calculado: 900,
    status_aprovacao: 'aprovado',
  },
  {
    id: 'log-3',
    nota_fiscal_id: 'nota-cccc3333',
    created_at: '2026-11-28T10:00:00Z',
    ncm: '2202.10.00',
    valor_credito_calculado: 100,
    status_aprovacao: 'pendente',
  },
];

const renderDialog = (onOpenChange = vi.fn()) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ValidarNotasDialog
        ncm="8517.62.00"
        empresaId="emp-1"
        logs={logs}
        onOpenChange={onOpenChange}
      />
    </QueryClientProvider>
  );
};

describe('ValidarNotasDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdate.mockReturnValue({ eq: mockEq });
    mockEq.mockResolvedValue({ error: null });
  });

  it('lista apenas as notas do NCM selecionado', () => {
    renderDialog();
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(screen.queryByText(/nota-cccc/i)).not.toBeInTheDocument();
  });

  it('aprova a nota pendente gravando status_aprovacao', async () => {
    renderDialog();
    await userEvent.click(screen.getByRole('button', { name: /aprovar nota nota-aaaa1111/i }));

    await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1));
    expect(mockUpdate.mock.calls[0][0]).toMatchObject({ status_aprovacao: 'aprovado' });
    expect(mockEq).toHaveBeenCalledWith('id', 'log-1');
  });

  it('desabilita a ação quando a nota já está aprovada', () => {
    renderDialog();
    expect(screen.getByRole('button', { name: /aprovar nota nota-bbbb2222/i })).toBeDisabled();
  });

  it('avisa quando não há notas para o NCM', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ValidarNotasDialog ncm="9999.99.99" empresaId="emp-1" logs={logs} onOpenChange={vi.fn()} />
      </QueryClientProvider>
    );
    expect(screen.getByText(/nenhuma nota auditada/i)).toBeInTheDocument();
  });
});
