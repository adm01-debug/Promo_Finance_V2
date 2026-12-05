import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AcordoParcelamento, ParcelaAcordo } from '@/hooks/useAcordosParcelamento.types';

const { buscarParcelas, registrarPagamento, cancelarAcordo, estado } = vi.hoisted(() => ({
  buscarParcelas: vi.fn(),
  registrarPagamento: vi.fn(),
  cancelarAcordo: vi.fn(),
  estado: { isRegistrandoPagamento: false, isCancelando: false },
}));

vi.mock('@/hooks/useAcordosParcelamento', () => ({
  useAcordosParcelamento: () => ({
    buscarParcelas,
    registrarPagamento,
    cancelarAcordo,
    isRegistrandoPagamento: estado.isRegistrandoPagamento,
    isCancelando: estado.isCancelando,
  }),
}));

import { ParcelasAcordoDialog } from '../ParcelasAcordoDialog';

const ACORDO = {
  id: 'ac-1',
  numero_acordo: 'AC-2026-001',
  status: 'ativo',
  numero_parcelas: 3,
  valor_total_acordo: 1500,
  data_primeiro_vencimento: '2026-12-10',
} as unknown as AcordoParcelamento;

const parcelas = (): ParcelaAcordo[] =>
  [1, 2, 3].map((n) => ({
    id: `p-${n}`,
    acordo_id: 'ac-1',
    numero_parcela: n,
    valor: 500,
    data_vencimento: `2027-0${n}-10`,
    data_pagamento: null,
    valor_pago: null,
    status: 'pendente',
    conta_receber_id: null,
    created_at: '2026-12-01',
  }));

const renderDialog = (acordo: AcordoParcelamento | null = ACORDO) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ParcelasAcordoDialog acordo={acordo} open onOpenChange={() => {}} />
    </QueryClientProvider>
  );
};

/**
 * Clica no botão de confirmar do ConfirmDialog do projeto. A âncora é um
 * elemento que só existe dentro da confirmação; dela subimos até o container.
 */
async function confirmar(ancora: () => HTMLElement | null): Promise<void> {
  await waitFor(() => expect(ancora()).not.toBeNull());
  // Rodapé do ConfirmDialog: o container `.bg-muted\/50` com botões.
  const rodapes = Array.from(
    document.querySelectorAll<HTMLElement>('[class*="bg-muted/50"]')
  ).filter((el) => el.querySelectorAll('button').length > 0);
  const rodape = rodapes[rodapes.length - 1];
  const botoes = rodape.querySelectorAll<HTMLButtonElement>('button');
  fireEvent.click(botoes[botoes.length - 1]);
}

beforeEach(() => {
  vi.clearAllMocks();
  estado.isRegistrandoPagamento = false;
  estado.isCancelando = false;
  buscarParcelas.mockResolvedValue(parcelas());
});

describe('etapa 149 — parcelas do acordo visíveis', () => {
  it('lista as parcelas com cabeçalho e valor formatado', async () => {
    renderDialog();

    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(4));
    expect(screen.getAllByText('R$ 500,00')).toHaveLength(3);
    expect(buscarParcelas).toHaveBeenCalledWith('ac-1');
  });

  it('avisa quando o acordo não tem parcelas em vez de quebrar', async () => {
    buscarParcelas.mockResolvedValue([]);
    renderDialog();

    expect(await screen.findByText(/ainda não tem parcelas/i)).toBeInTheDocument();
  });
});

describe('etapa 150 — registrar pagamento da parcela', () => {
  it('chama registrarPagamento com a parcela, o valor cheio e a data de hoje', async () => {
    renderDialog();
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(4));

    fireEvent.click(screen.getAllByRole('button', { name: /registrar pagamento/i })[0]);
    await confirmar(() => document.querySelector('#valor-pago'));

    expect(registrarPagamento).toHaveBeenCalledWith({
      parcelaId: 'p-1',
      valorPago: 500,
      dataPagamento: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
  });

  it('desabilita o botão durante o registro para não ratear duas vezes', async () => {
    estado.isRegistrandoPagamento = true;
    renderDialog();
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(4));

    screen.getAllByRole('button', { name: /registrar pagamento/i }).forEach((botao) => {
      expect(botao).toBeDisabled();
    });
  });

  it('não oferece pagamento para parcela já paga', async () => {
    buscarParcelas.mockResolvedValue([
      { ...parcelas()[0], status: 'pago', data_pagamento: '2026-12-10', valor_pago: 500 },
    ]);
    renderDialog();

    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2));
    expect(screen.queryByRole('button', { name: /registrar pagamento/i })).toBeNull();
  });
});

describe('etapa 151 — cancelar acordo', () => {
  it('cancela o acordo ativo depois de confirmar, anunciando o efeito', async () => {
    renderDialog();
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(4));

    fireEvent.click(screen.getByRole('button', { name: /cancelar acordo/i }));
    expect(
      await screen.findByText(/voltam a ser cobradas pela régua automática/i)
    ).toBeInTheDocument();
    await confirmar(
      () =>
        Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] p')).find((p) =>
          /régua automática/i.test(p.textContent ?? '')
        ) as HTMLElement | null
    );

    expect(cancelarAcordo).toHaveBeenCalledWith('ac-1');
  });

  it('não oferece cancelamento de acordo já cancelado', async () => {
    renderDialog({ ...ACORDO, status: 'cancelado' } as AcordoParcelamento);
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(4));

    expect(screen.queryByRole('button', { name: /cancelar acordo/i })).toBeNull();
  });

  it('desabilita o cancelamento enquanto a mutation corre', async () => {
    estado.isCancelando = true;
    renderDialog();
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(4));

    expect(screen.getByRole('button', { name: /cancelar acordo/i })).toBeDisabled();
  });
});
