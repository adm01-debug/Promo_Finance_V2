/**
 * N-145: o acordo grava um compromisso de varias parcelas. Antes ia direto do
 * formulario para a RPC; agora passa por uma leitura final (ConfirmDialog
 * warning) e so grava depois do "Criar acordo".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AcordoParcelamentoDialog } from '../AcordoParcelamentoDialog';

const criarAcordo = vi.fn();

vi.mock('@/hooks/useAcordosParcelamento', () => ({
  useAcordosParcelamento: () => ({ criarAcordo, isCriando: false }),
}));
vi.mock('@/hooks/useConfetti', () => ({ useConfetti: () => ({ customCelebration: vi.fn() }) }));
vi.mock('@/lib/sound-feedback', () => ({ sounds: { success: vi.fn() } }));

function montar(onOpenChange = vi.fn()) {
  return render(
    <AcordoParcelamentoDialog
      open
      onOpenChange={onOpenChange}
      empresaId="e-1"
      clienteNome="Cliente Rev"
      valorTotal={900}
      contasReceberId={['cr-9']}
    />
  );
}

describe('AcordoParcelamentoDialog - revisao antes de gravar (N-145)', () => {
  beforeEach(() => {
    criarAcordo.mockClear();
  });

  it('nao grava o acordo so por enviar o formulario', async () => {
    montar();
    await userEvent.click(screen.getByRole('button', { name: /Revisar e criar/i }));

    expect(criarAcordo).not.toHaveBeenCalled();
  });

  it('mostra o resumo com total, primeira parcela e tabela das parcelas', async () => {
    montar();
    await userEvent.click(screen.getByRole('button', { name: /Revisar e criar/i }));

    expect(screen.getByText('Confirmar acordo de parcelamento')).toBeInTheDocument();
    expect(screen.getByText('Cliente Rev')).toBeInTheDocument();
    expect(screen.getByText('Total do acordo')).toBeInTheDocument();
    expect(screen.getByText('Primeira parcela')).toBeInTheDocument();
    // 900 / 3 parcelas
    expect(screen.getAllByText(/3x de/).length).toBeGreaterThan(0);
    expect(screen.getByText('1 de 3')).toBeInTheDocument();
    expect(screen.getByText('3 de 3')).toBeInTheDocument();
  });

  it('grava somente depois de confirmar, com o numero de parcelas revisado', async () => {
    montar();
    await userEvent.click(screen.getByRole('button', { name: /Revisar e criar/i }));
    await userEvent.click(screen.getByRole('button', { name: /^Criar acordo$/i }));

    expect(criarAcordo).toHaveBeenCalledTimes(1);
    const [payload] = criarAcordo.mock.calls[0];
    expect(payload.numero_parcelas).toBe(3);
    expect(payload.cliente_nome).toBe('Cliente Rev');
    expect(payload.valor_original).toBe(900);
  });
});
