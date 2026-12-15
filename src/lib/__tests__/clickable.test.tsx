import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { clickable } from '../clickable';

describe('clickable (E-095)', () => {
  it('vira botão focável e dispara a ação no clique, Enter e Espaço', () => {
    const acao = vi.fn();
    render(<div {...clickable(acao)}>Abrir</div>);
    const el = screen.getByRole('button', { name: 'Abrir' });

    expect(el).toHaveAttribute('tabindex', '0');
    fireEvent.click(el);
    fireEvent.keyDown(el, { key: 'Enter' });
    fireEvent.keyDown(el, { key: ' ' });
    fireEvent.keyDown(el, { key: 'a' });
    expect(acao).toHaveBeenCalledTimes(3);
  });

  it('não sequestra Enter de um controle interno', () => {
    const acao = vi.fn();
    render(
      <div {...clickable(acao)}>
        <input aria-label="interno" />
      </div>
    );
    fireEvent.keyDown(screen.getByLabelText('interno'), { key: 'Enter' });
    expect(acao).not.toHaveBeenCalled();
  });

  it('sem ação o elemento continua estático', () => {
    render(<div {...clickable(undefined)}>Fixo</div>);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Fixo')).not.toHaveAttribute('tabindex');
  });
});
