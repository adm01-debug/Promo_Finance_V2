/**
 * E-117 - useConfirm: a ação destrutiva só roda depois que o usuário confirma.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useConfirm } from '@/hooks/useConfirm';

function Alvo({ acao }: { acao: () => void | Promise<void> }) {
  const { confirmar, confirmDialog } = useConfirm();
  return (
    <>
      <button type="button" onClick={() => confirmar({ title: 'Excluir o item X?' }, acao)}>
        lixeira
      </button>
      {confirmDialog}
    </>
  );
}

describe('useConfirm (E-117)', () => {
  it('abre a confirmação sem executar; executa só ao confirmar e fecha', async () => {
    const acao = vi.fn();
    render(<Alvo acao={acao} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('lixeira'));

    const dialogo = screen.getByRole('dialog');
    expect(dialogo).toHaveTextContent('Excluir o item X?');
    expect(dialogo).toHaveTextContent('Esta ação não pode ser desfeita.');
    expect(acao).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(acao).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('cancelar fecha sem executar', () => {
    const acao = vi.fn();
    render(<Alvo acao={acao} />);
    fireEvent.click(screen.getByText('lixeira'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(acao).not.toHaveBeenCalled();
  });

  it('mantém o diálogo aberto e desabilitado enquanto a ação assíncrona roda', async () => {
    let terminar: () => void = () => {};
    const acao = vi.fn(
      () =>
        new Promise<void>((r) => {
          terminar = r;
        })
    );
    render(<Alvo acao={acao} />);
    fireEvent.click(screen.getByText('lixeira'));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled());
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    terminar();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
