/**
 * N-094 - o <main> do shell é nomeado pelo h1 da página, inclusive quando a
 * página (lazy) troca dentro do shell sem remontá-lo.
 */
import { describe, expect, it } from 'vitest';
import { useRef, type ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { useMainHeadingLabel } from './useMainHeadingLabel';

function Shell({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useMainHeadingLabel(ref);
  return (
    <main ref={ref} id="main-content">
      {children}
    </main>
  );
}

describe('useMainHeadingLabel (N-094)', () => {
  it('liga o main ao h1 que já tem id', () => {
    render(
      <Shell>
        <h1 id="titulo-cp">Contas a Pagar</h1>
      </Shell>
    );
    expect(screen.getByRole('main', { name: 'Contas a Pagar' })).toHaveAttribute(
      'aria-labelledby',
      'titulo-cp'
    );
  });

  it('dá id ao h1 sem id e religa quando a página troca', async () => {
    const { rerender } = render(
      <Shell>
        <p>carregando</p>
      </Shell>
    );
    expect(screen.getByRole('main')).not.toHaveAttribute('aria-labelledby');

    rerender(
      <Shell>
        <h1>Fluxo de Caixa</h1>
      </Shell>
    );
    await waitFor(() =>
      expect(screen.getByRole('main', { name: 'Fluxo de Caixa' })).toBeInTheDocument()
    );

    rerender(
      <Shell>
        <h1 id="dre">DRE</h1>
      </Shell>
    );
    await waitFor(() =>
      expect(screen.getByRole('main', { name: 'DRE' })).toHaveAttribute('aria-labelledby', 'dre')
    );
  });

  it('sem h1 o main não aponta para id inexistente', async () => {
    const { rerender } = render(
      <Shell>
        <h1 id="x">X</h1>
      </Shell>
    );
    rerender(
      <Shell>
        <p>sem título</p>
      </Shell>
    );
    await waitFor(() => expect(screen.getByRole('main')).not.toHaveAttribute('aria-labelledby'));
  });
});
