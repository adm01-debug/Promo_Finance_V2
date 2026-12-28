import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import { ConfirmDialog } from '../confirm-dialog';
import { ConfirmationDialog } from '../confirmation-dialog';
import { Dialog, DialogContent, DialogTitle } from '../dialog';

const confirmou = vi.fn();

function Cenario() {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button onClick={() => setAberto(true)}>Aprovar</button>
      <ConfirmDialog
        open={aberto}
        onOpenChange={setAberto}
        onConfirm={confirmou}
        title="Aprovar pagamento"
        confirmText="Confirmar"
      />
    </>
  );
}

const abrir = async () => {
  render(<Cenario />);
  await userEvent.click(screen.getByText('Aprovar'));
};

describe('ConfirmDialog — gestão de foco', () => {
  it('ao abrir, o foco vai para Cancelar', async () => {
    await abrir();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  });

  it('Tab não escapa do diálogo', async () => {
    await abrir();
    screen.getByRole('button', { name: 'Confirmar' }).focus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Fechar' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Confirmar' })).toHaveFocus();
  });

  it('ao fechar, o foco volta para quem abriu', async () => {
    await abrir();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.getByText('Aprovar')).toHaveFocus());
  });
});

describe.each([
  ['ConfirmDialog', ConfirmDialog],
  ['ConfirmationDialog', ConfirmationDialog],
] as const)('%s por cima de outro diálogo', (_nome, Componente) => {
  function PorCima({ carregando = false }: { carregando?: boolean }) {
    const [baixo, setBaixo] = useState(true);
    const [cima, setCima] = useState(false);
    const props = {
      isOpen: cima,
      onClose: () => setCima(false),
      onConfirm: confirmou,
      title: 'Tem certeza?',
      message: 'mensagem',
      confirmText: 'Sim, pagar',
      isLoading: carregando,
    };
    return (
      <>
        <p>{baixo ? 'baixo aberto' : 'baixo fechado'}</p>
        <Dialog open={baixo} onOpenChange={setBaixo}>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Pagamento</DialogTitle>
            <button onClick={() => setCima(true)}>Pagar</button>
          </DialogContent>
        </Dialog>
        <Componente {...props} />
      </>
    );
  }

  const pedirConfirmacao = async (props = {}) => {
    render(<PorCima {...props} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pagar' }));
  };

  it('recebe o clique e não fecha o de baixo', async () => {
    confirmou.mockClear();
    await pedirConfirmacao();
    // userEvent recusa clicar onde o navegador não entregaria o clique (pointer-events: none).
    await userEvent.click(screen.getByRole('button', { name: 'Sim, pagar' }));
    expect(confirmou).toHaveBeenCalledTimes(1);
    expect(screen.getByText('baixo aberto')).toBeInTheDocument();
  });

  it('Esc fecha só a confirmação e o foco volta', async () => {
    await pedirConfirmacao();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByText('Tem certeza?')).not.toBeInTheDocument());
    expect(screen.getByText('baixo aberto')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Pagar' })).toHaveFocus());
  });

  it('enquanto processa, Esc não fecha', async () => {
    await pedirConfirmacao({ carregando: true });
    await userEvent.keyboard('{Escape}');
    expect(screen.getByText('Tem certeza?')).toBeInTheDocument();
  });
});
