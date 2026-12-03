/**
 * N-077 - pagamento registrado: o toast de sucesso leva "Ver conta" até a
 * linha na lista de contas a pagar (/contas-pagar?highlight=<id>).
 */
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  toastPaymentSuccess: vi.fn(),
  update: vi.fn(),
}));

vi.mock('@/hooks/useAprovacoes', () => ({
  useConfiguracaoAprovacao: () => ({ data: null }),
  useCriarSolicitacaoAprovacao: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useFinancialData', () => ({ useContasBancarias: () => ({ data: [] }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      update: (...args: unknown[]) => {
        mocks.update(...args);
        return { eq: () => Promise.resolve({ error: null }) };
      },
    }),
  },
}));
vi.mock('@/lib/toast-confetti', () => ({ toastPaymentSuccess: mocks.toastPaymentSuccess }));
vi.mock('@/lib/sound-feedback', () => ({ sounds: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/haptic-feedback', () => ({ haptic: vi.fn() }));

import { RegistrarPagamentoDialog } from '../RegistrarPagamentoDialog';

const conta = {
  id: 'cp-42',
  empresa_id: 'e1',
  fornecedor_nome: 'Fornecedor',
  descricao: 'Título',
  valor: 300,
  valor_pago: null,
  data_vencimento: '2026-12-01',
  status: 'pendente',
};

describe('RegistrarPagamentoDialog — toast com link (N-077)', () => {
  it('sucesso mostra "Ver conta" apontando para a linha destacada', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const Wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    render(
      <Wrapper>
        <RegistrarPagamentoDialog conta={conta} open onOpenChange={() => {}} empresaId="e1" />
      </Wrapper>
    );

    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(mocks.toastPaymentSuccess).toHaveBeenCalled());
    expect(mocks.update).toHaveBeenCalled();
    expect(mocks.toastPaymentSuccess).toHaveBeenCalledWith(expect.any(String), {
      label: 'Ver conta',
      to: '/contas-pagar?highlight=cp-42',
    });
  });
});
