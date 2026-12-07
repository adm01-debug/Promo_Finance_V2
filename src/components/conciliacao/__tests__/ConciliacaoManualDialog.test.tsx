import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { ConciliacaoManualDialog } from '../ConciliacaoManualDialog';
import type { LancamentoSistema } from '@/lib/transaction-matcher';

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  showError: vi.fn(),
  haptic: vi.fn(),
  aprenderRegra: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { error: mocks.toastError, success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/hooks/useConciliacao', () => ({
  useConciliacao: () => ({
    confirmarConciliacao: { mutateAsync: mocks.mutateAsync, isPending: false },
  }),
}));

vi.mock('@/components/wrappers/CelebrationActions', () => ({
  useCelebrations: () => ({ error: mocks.showError }),
}));

vi.mock('@/lib/haptic-feedback', () => ({ haptic: mocks.haptic }));

vi.mock('@/hooks/useRegrasConciliacao', () => ({
  aprenderRegra: mocks.aprenderRegra,
}));

vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn() },
}));

const transacao = {
  id: 'tx-1',
  data: new Date('2025-01-15'),
  descricao: 'Pagamento cliente',
  valor: 100,
  tipo: 'credito' as const,
};

const lancamento: LancamentoSistema = {
  id: 'lanc-1',
  tipo: 'receber',
  descricao: 'Fatura janeiro',
  valor: 100,
  dataVencimento: new Date('2025-01-20'),
  entidade: 'Empresa XPTO',
  status: 'aberto',
};

function renderDialog(onSuccess = vi.fn()) {
  return render(
    <ConciliacaoManualDialog
      open={true}
      onOpenChange={vi.fn()}
      transacao={transacao}
      lancamentos={[lancamento]}
      onSuccess={onSuccess}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.aprenderRegra.mockResolvedValue(undefined);
});

describe('ConciliacaoManualDialog — fluxo de confirmação', () => {
  it('chama mutateAsync antes de invocar onSuccess no caminho feliz', async () => {
    mocks.mutateAsync.mockResolvedValue(undefined);
    const onSuccess = vi.fn();
    renderDialog(onSuccess);

    await userEvent.click(screen.getByRole('radio'));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar Conciliação' }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith('tx-1', 'lanc-1', 'receber'));

    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      transacaoId: 'tx-1',
      contaPagarId: undefined,
      contaReceberId: 'lanc-1',
      ajusteCentavos: 0,
    });
    // Garante ordenação: mutateAsync sempre antes de onSuccess
    expect(mocks.mutateAsync.mock.invocationCallOrder[0]).toBeLessThan(
      onSuccess.mock.invocationCallOrder[0]
    );
  });

  it('não invoca onSuccess quando mutateAsync rejeita', async () => {
    mocks.mutateAsync.mockRejectedValue(new Error('DB error'));
    const onSuccess = vi.fn();
    renderDialog(onSuccess);

    await userEvent.click(screen.getByRole('radio'));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar Conciliação' }));

    await waitFor(() =>
      expect(mocks.showError).toHaveBeenCalledWith('Erro ao conciliar transação')
    );

    expect(mocks.mutateAsync).toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});

describe('ConciliacaoManualDialog — valor tem que conferir (ACH-RN-02, etapa 097)', () => {
  function renderCom(valorTitulo: number) {
    const onSuccess = vi.fn();
    render(
      <ConciliacaoManualDialog
        open={true}
        onOpenChange={vi.fn()}
        transacao={transacao}
        lancamentos={[{ ...lancamento, valor: valorTitulo }]}
        onSuccess={onSuccess}
      />
    );
    return onSuccess;
  }

  it('depósito de 100 contra título de 1.000 não concilia e o botão fica bloqueado', async () => {
    mocks.mutateAsync.mockResolvedValue(undefined);
    const onSuccess = renderCom(1000);

    await userEvent.click(screen.getByRole('radio'));
    expect(screen.getByRole('button', { name: 'Confirmar Conciliação' })).toBeDisabled();
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('diferença dentro da tolerância segue e leva o ajuste em centavos', async () => {
    mocks.mutateAsync.mockResolvedValue(undefined);
    const onSuccess = renderCom(100.3);

    await userEvent.click(screen.getByRole('radio'));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar Conciliação' }));

    await waitFor(() => expect(mocks.mutateAsync).toHaveBeenCalled());
    const payload = mocks.mutateAsync.mock.calls[0][0];
    expect(payload.contaReceberId).toBe('lanc-1');
    expect(payload.ajusteCentavos).toBeCloseTo(-0.3, 5);
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(mocks.toastError).not.toHaveBeenCalled();
  });
});
