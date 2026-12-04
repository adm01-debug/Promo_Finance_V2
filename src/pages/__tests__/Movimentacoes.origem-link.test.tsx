import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Movimentacao } from '@/hooks/useFinancialOperations';
import Movimentacoes from '../Movimentacoes';

const CONTA_PAGAR = '11111111-1111-4111-8111-111111111111';
const CONTA_RECEBER = '22222222-2222-4222-8222-222222222222';

function mov(over: Partial<Movimentacao>): Movimentacao {
  return {
    id: '99999999-9999-4999-8999-999999999999',
    empresa_id: 'e',
    conta_bancaria_id: 'c',
    tipo: 'saida',
    descricao: 'Pagamento fornecedor',
    valor: 100,
    data_movimentacao: '2026-12-01T00:00:00.000Z',
    ...over,
  } as Movimentacao;
}

const dados: Movimentacao[] = [
  mov({ id: 'a0000000-0000-4000-8000-000000000001', conta_pagar_id: CONTA_PAGAR }),
  mov({ id: 'a0000000-0000-4000-8000-000000000002', conta_receber_id: CONTA_RECEBER }),
  mov({ id: 'a0000000-0000-4000-8000-000000000003', transferencia_id: 't-1' }),
  mov({ id: 'a0000000-0000-4000-8000-000000000004' }),
];

vi.mock('@/hooks/useFinancialOperations', async (orig) => {
  const real = await orig<typeof import('@/hooks/useFinancialOperations')>();
  return {
    ...real,
    useMovimentacoes: () => ({
      data: { items: dados, truncated: false },
      isLoading: false,
    }),
  };
});

function renderTela() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/movimentacoes']}>
        <Movimentacoes />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Movimentações — link para a origem (etapa 137)', () => {
  it('título a pagar aponta para o deep-link de contas a pagar', () => {
    renderTela();
    const links = screen.getAllByTestId('movimentacao-origem-link');
    expect(links[0].getAttribute('href')).toBe(`/contas-pagar?highlight=${CONTA_PAGAR}`);
    expect(links[0].textContent).toBe('Ver título a pagar');
  });

  it('título a receber e transferência levam aos seus destinos', () => {
    renderTela();
    const links = screen.getAllByTestId('movimentacao-origem-link');
    expect(links[1].getAttribute('href')).toBe(`/contas-receber?highlight=${CONTA_RECEBER}`);
    expect(links[2].getAttribute('href')).toBe('/tesouraria');
    expect(links[2].textContent).toBe('Ver transferência');
  });

  it('origem sem vínculo não renderiza link', () => {
    renderTela();
    // 4 movimentações, só as 3 com vínculo ganham link.
    expect(screen.getAllByTestId('movimentacao-origem-link')).toHaveLength(3);
    expect(screen.getAllByText('Pagamento fornecedor')).toHaveLength(4);
  });
});
