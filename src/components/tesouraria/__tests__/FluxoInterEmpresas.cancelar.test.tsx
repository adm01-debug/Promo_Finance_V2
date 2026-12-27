import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { pedir, decidir } = vi.hoisted(() => ({ pedir: vi.fn(), decidir: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'eu' } }) }));
vi.mock('@/hooks/useFinancialData', () => ({
  useEmpresas: () => ({ data: [], isLoading: false }),
  useContasBancarias: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/hooks/useCancelarTransferencia', () => ({
  usePedidosCancelamento: () => ({
    data: [
      {
        id: 'p-3',
        transferencia_id: 'tr-3',
        pedido_por: 'outra',
        quem: 'Bia',
        pedido_em: '2026-12-27',
        motivo: 'conta errada',
        valor: 70,
        descricao: 'Pedida',
      },
    ],
  }),
  usePedirCancelamento: () => ({ mutate: pedir, isPending: false }),
  useDecidirCancelamento: () => ({ mutate: decidir, isPending: false }),
}));
const t = (id: string, descricao: string, resto: object = {}) => ({
  id,
  descricao,
  valor: 100,
  status: 'concluido',
  conta_destino_id: 'c2',
  ...resto,
});
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => ({
          limit: async () => ({
            data: [
              t('tr-1', 'Aporte'),
              t('tr-2', 'Antiga', { status: 'cancelado' }),
              t('tr-3', 'Pedida'),
              t('tr-4', 'Para fora', { conta_destino_id: null }),
            ],
            error: null,
          }),
        }),
      }),
    }),
  },
}));

import { PedidosCancelarTransferencia } from '@/components/aprovacoes/PedidosCancelarTransferencia';
import { FluxoInterEmpresas } from '../FluxoInterEmpresas';

describe('cancelar transferência com duas pessoas', () => {
  beforeEach(() => vi.clearAllMocks());

  it('pede com o motivo, só para a que está ativa entre contas', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <FluxoInterEmpresas />
      </QueryClientProvider>
    );
    expect(await screen.findByText('Cancelada')).toBeInTheDocument();
    expect(screen.getByText('Cancelamento pedido')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pedir cancelamento' }));
    const enviar = screen.getByRole('button', { name: 'Enviar pedido' });
    expect(enviar).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Motivo do cancelamento'), 'conta errada');
    await userEvent.click(enviar);
    expect(pedir).toHaveBeenCalledWith({ transferenciaId: 'tr-1', motivo: 'conta errada' });
  });

  it('outra pessoa confirma, depois de perguntar', async () => {
    render(<PedidosCancelarTransferencia />);
    expect(screen.getByText(/Bia, em .*: conta errada/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar transferência' }));
    expect(decidir).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Sim, cancelar' }));
    expect(decidir).toHaveBeenCalledWith({ pedidoId: 'p-3', confirmar: true });
  });
});
