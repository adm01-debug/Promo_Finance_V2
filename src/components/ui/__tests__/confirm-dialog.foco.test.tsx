import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ConfirmDialog } from '../confirm-dialog';

function Cenario() {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button onClick={() => setAberto(true)}>Aprovar</button>
      <ConfirmDialog
        open={aberto}
        onOpenChange={setAberto}
        onConfirm={vi.fn()}
        title="Aprovar pagamento"
        confirmText="Confirmar"
      />
    </>
  );
}

describe('ConfirmDialog — gestão de foco', () => {
  it('ao abrir, o foco vai para Cancelar', () => {
    render(<Cenario />);
    fireEvent.click(screen.getByText('Aprovar'));
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  });

  it('Tab no último controle volta para o primeiro (não escapa do diálogo)', () => {
    render(<Cenario />);
    fireEvent.click(screen.getByText('Aprovar'));
    const confirmar = screen.getByRole('button', { name: 'Confirmar' });
    confirmar.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(screen.getByRole('button', { name: 'Fechar' })).toHaveFocus();
  });

  it('Shift+Tab no primeiro controle vai para o último', () => {
    render(<Cenario />);
    fireEvent.click(screen.getByText('Aprovar'));
    screen.getByRole('button', { name: 'Fechar' }).focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(screen.getByRole('button', { name: 'Confirmar' })).toHaveFocus();
  });

  it('com outro modal aberto por cima, não rouba o Tab', () => {
    render(<Cenario />);
    fireEvent.click(screen.getByText('Aprovar'));
    const outro = document.createElement('div');
    outro.setAttribute('role', 'dialog');
    outro.setAttribute('data-state', 'open');
    outro.innerHTML = '<button>Outro</button><button>Outro 2</button>';
    document.body.appendChild(outro);
    const botao = outro.querySelector('button') as HTMLButtonElement;
    botao.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(botao).toHaveFocus();
    outro.remove();
  });

  it('ao fechar, o foco volta para quem abriu', () => {
    render(<Cenario />);
    const abrir = screen.getByText('Aprovar');
    abrir.focus();
    fireEvent.click(abrir);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(abrir).toHaveFocus();
  });
});
