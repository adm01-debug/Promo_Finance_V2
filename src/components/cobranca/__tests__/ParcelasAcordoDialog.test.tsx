import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AcordoParcelamento, ParcelaAcordo } from '@/hooks/useAcordosParcelamento.types';
import { ParcelasAcordoDialog } from '../ParcelasAcordoDialog';
import { AcordosAtivosPanel } from '../AcordosAtivosPanel';

afterEach(cleanup);

const mocks = vi.hoisted(() => ({
  buscarParcelas: vi.fn(),
  registrarPagamento: vi.fn(),
  cancelarAcordo: vi.fn(),
  flags: { isRegistrandoPagamento: false, isCancelandoAcordo: false },
  acordos: [] as unknown[],
  isLoading: false,
}));

vi.mock('@/hooks/useAcordosParcelamento', () => ({
  useAcordosParcelamento: () => ({
    acordos: mocks.acordos,
    isLoading: mocks.isLoading,
    buscarParcelas: mocks.buscarParcelas,
    registrarPagamento: mocks.registrarPagamento,
    cancelarAcordo: mocks.cancelarAcordo,
    isRegistrandoPagamento: mocks.flags.isRegistrandoPagamento,
    isCancelandoAcordo: mocks.flags.isCancelandoAcordo,
  }),
}));

const acordo: AcordoParcelamento = {
  id: 'ac-1',
  numero_acordo: 'AC-001',
  cliente_id: null,
  cliente_nome: 'Cliente Teste',
  cliente_email: null,
  cliente_telefone: null,
  valor_original: 1000,
  valor_total_acordo: 1000,
  desconto_aplicado: 0,
  juros_aplicado: 0,
  numero_parcelas: 2,
  valor_parcela: 500,
  data_primeiro_vencimento: '2026-12-10',
  dia_vencimento: 10,
  status: 'ativo',
  observacoes: null,
  contas_receber_ids: ['conta-1'],
  empresa_id: 'emp-1',
  created_by: 'user-1',
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

const parcela = (over: Partial<ParcelaAcordo>): ParcelaAcordo => ({
  id: 'p-1',
  acordo_id: 'ac-1',
  numero_parcela: 1,
  valor: 500,
  data_vencimento: '2026-12-10',
  data_pagamento: null,
  valor_pago: null,
  status: 'pendente',
  conta_receber_id: 'conta-1',
  created_at: '2026-12-01T00:00:00Z',
  ...over,
});

const renderizar = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

/** Último botão do rodapé do ConfirmDialog é sempre o de confirmação. */
const botaoConfirmar = (dialogo: HTMLElement) => {
  const botoes = Array.from(dialogo.querySelectorAll('button'));
  return botoes[botoes.length - 1];
};

beforeEach(() => {
  mocks.buscarParcelas.mockReset().mockResolvedValue([parcela({})]);
  mocks.registrarPagamento.mockReset();
  mocks.cancelarAcordo.mockReset();
  mocks.flags.isRegistrandoPagamento = false;
  mocks.flags.isCancelandoAcordo = false;
});

describe('ParcelasAcordoDialog', () => {
  it('registra o pagamento da parcela com o valor cheio e a data escolhida', async () => {
    renderizar(<ParcelasAcordoDialog acordo={acordo} open onOpenChange={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: /Registrar pagamento/i }));
    const dataPagamento = await screen.findByLabelText(/Data do pagamento/i);
    fireEvent.change(dataPagamento, { target: { value: '2026-12-15' } });
    const dialogoConfirmacao = dataPagamento.closest('div[role="dialog"]') as HTMLElement;
    fireEvent.click(botaoConfirmar(dialogoConfirmacao));

    await waitFor(() =>
      expect(mocks.registrarPagamento).toHaveBeenCalledWith(
        { parcelaId: 'p-1', valorPago: 500, dataPagamento: '2026-12-15' },
        expect.any(Object)
      )
    );
  });

  it('bloqueia novo pagamento enquanto um está em andamento', async () => {
    mocks.flags.isRegistrandoPagamento = true;
    mocks.buscarParcelas.mockResolvedValue([parcela({ status: 'vencido' })]);
    renderizar(<ParcelasAcordoDialog acordo={acordo} open onOpenChange={vi.fn()} />);

    const botao = await screen.findByRole('button', { name: /Registrar pagamento/i });
    expect(botao).toBeDisabled();
  });

  it('não oferece pagamento para parcela já quitada', async () => {
    mocks.buscarParcelas.mockResolvedValue([parcela({ status: 'pago', valor_pago: 500 })]);
    renderizar(<ParcelasAcordoDialog acordo={acordo} open onOpenChange={vi.fn()} />);

    expect(await screen.findByText('Pago')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Registrar pagamento/i })).toBeNull();
  });

  it('cancela o acordo só depois da confirmação', async () => {
    renderizar(<ParcelasAcordoDialog acordo={acordo} open onOpenChange={vi.fn()} />);

    const lista = (await screen.findAllByRole('dialog'))[0];
    fireEvent.click(within(lista).getByText('Cancelar acordo'));
    expect(mocks.cancelarAcordo).not.toHaveBeenCalled();

    const titulo = await screen.findByText('Cancelar este acordo?');
    fireEvent.click(botaoConfirmar(titulo.closest('[role="dialog"]') as HTMLElement));

    await waitFor(() => expect(mocks.cancelarAcordo).toHaveBeenCalled());
    expect(mocks.cancelarAcordo.mock.calls[0][0]).toBe('ac-1');
  });

  it('não mostra cancelamento para acordo já encerrado', async () => {
    renderizar(
      <ParcelasAcordoDialog
        acordo={{ ...acordo, status: 'cancelado' }}
        open
        onOpenChange={vi.fn()}
      />
    );

    await screen.findByText(/Parcelas do acordo AC-001/);
    expect(screen.queryByRole('button', { name: /Cancelar acordo/i })).toBeNull();
  });
});

describe('AcordosAtivosPanel', () => {
  beforeEach(() => {
    mocks.acordos = [acordo];
    mocks.isLoading = false;
  });

  it('abre as parcelas do acordo selecionado', async () => {
    renderizar(<AcordosAtivosPanel />);

    fireEvent.click(await screen.findByRole('button', { name: /Ver parcelas/i }));
    expect(await screen.findByText(/Parcelas do acordo AC-001/)).toBeInTheDocument();
  });

  it('mostra estado vazio quando não há acordos', async () => {
    mocks.acordos = [];
    renderizar(<AcordosAtivosPanel />);
    expect(await screen.findByText('Nenhum acordo registrado ainda.')).toBeInTheDocument();
  });
});
