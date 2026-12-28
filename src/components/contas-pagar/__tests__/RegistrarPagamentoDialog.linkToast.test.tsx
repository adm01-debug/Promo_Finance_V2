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
  rpc: vi.fn(),
  invoke: vi.fn(() => Promise.resolve({ error: null })),
  toast: vi.fn(),
}));

vi.mock('@/hooks/useSituacaoAprovacaoConta', () => ({
  useSituacaoAprovacaoConta: () => ({
    data: {
      exige: false,
      liberada: null,
      cadastro: 'ok',
      valor_na_alcada: 0,
      limite_analista: 5000,
    },
    isPending: false,
    isError: false,
  }),
}));
vi.mock('@/hooks/use-toast', () => ({ toast: mocks.toast }));

vi.mock('@/hooks/useAprovacoes', () => ({
  useConfiguracaoAprovacao: () => ({ data: null }),
  useCriarSolicitacaoAprovacao: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useFinancialData', () => ({ useContasBancarias: () => ({ data: [] }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => mocks.invoke(...(args as [])) },
    rpc: (...args: unknown[]) => {
      mocks.rpc(...args);
      return Promise.resolve({ error: null });
    },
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

    // RB-011: pagamento manual só fecha com comprovante.
    fireEvent.change(document.querySelector('#comprovante-pagamento') as HTMLInputElement, {
      target: { files: [new File(['%PDF-1.4'], 'comprovante.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    await waitFor(() => expect(mocks.toastPaymentSuccess).toHaveBeenCalled());
    const [funcao, opcoes] = mocks.invoke.mock.calls[0] as unknown as [string, { body: FormData }];
    expect(funcao).toBe('upload-anexo');
    expect(opcoes.body.get('finalidade')).toBe('comprovante_pagamento');
    expect(opcoes.body.get('entidade_id')).toBe('cp-42');
    expect(mocks.rpc).toHaveBeenCalledWith('registrar_pagamento_titulo', expect.any(Object));
    expect(mocks.toastPaymentSuccess).toHaveBeenCalledWith(expect.any(String), {
      label: 'Ver conta',
      to: '/contas-pagar?highlight=cp-42',
    });
  });

  it('sem comprovante não registra: nem sobe arquivo nem chama o banco', async () => {
    mocks.rpc.mockClear();
    mocks.invoke.mockClear();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <RegistrarPagamentoDialog conta={conta} open onOpenChange={() => {}} empresaId="e1" />
      </QueryClientProvider>
    );

    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Comprovante obrigatório', variant: 'destructive' })
      )
    );
    expect(mocks.invoke).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
