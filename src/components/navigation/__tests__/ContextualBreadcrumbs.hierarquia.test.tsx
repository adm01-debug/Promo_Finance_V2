/**
 * N-069 / N-070 - a trilha é navegação secundária: inline e discreta (sem card
 * elevado competindo com o h1 do PageHeader) e com espaçamento enxuto acima do
 * conteúdo (trilha mb-4 + PageHeader mb-8 em vez de mb-6 + mb-12).
 */
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { PageHeader } from '@/components/layout/PageHeader';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ContextualBreadcrumbs } from '@/components/navigation/ContextualBreadcrumbs';

function trilha(rota: string) {
  const { container } = render(
    <MemoryRouter initialEntries={[rota]}>
      <TooltipProvider>
        <ContextualBreadcrumbs />
      </TooltipProvider>
    </MemoryRouter>
  );
  return container.firstElementChild as HTMLElement | null;
}

describe('ContextualBreadcrumbs - hierarquia visual (N-069, N-070)', () => {
  it('renderiza a trilha inline, sem card (fundo, borda, sombra, raio, padding)', () => {
    const raiz = trilha('/contas-pagar/nova');
    expect(raiz).not.toBeNull();
    expect(screen.getByRole('navigation', { name: 'Trilha de navegação' })).toBeInTheDocument();
    const classes = raiz!.className.split(/\s+/);
    for (const proibida of ['bg-card', 'border', 'border-border', 'shadow-sm', 'rounded-lg']) {
      expect(classes, proibida).not.toContain(proibida);
    }
    expect(classes.some((c) => /^(px|py|p)-\d/.test(c))).toBe(false);
    expect(classes).toEqual(expect.arrayContaining(['text-sm', 'text-muted-foreground', 'mb-4']));
    expect(classes).not.toContain('mb-6');
  });

  it('PageHeader usa mb-8 (era mb-12) abaixo do título', () => {
    const { container } = render(<PageHeader title="Contas a Pagar" />);
    const header = container.firstElementChild as HTMLElement;
    expect(header).toHaveClass('mb-8');
    expect(header).not.toHaveClass('mb-12');
    expect(screen.getByRole('heading', { level: 1, name: 'Contas a Pagar' })).toBeInTheDocument();
  });
});
