/**
 * E-131 - formulário longo em dialog: o DialogContent limita a altura à
 * viewport e rola por dentro em todos os breakpoints, com título e ações
 * fixos (sticky) enquanto o corpo rola. jsdom não faz layout; o comportamento
 * de rolagem foi conferido no Chrome a 1280x768 (header/rodapé parados após
 * rolar 600px). Aqui garantimos as classes que produzem esse layout.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

function renderDialog() {
  render(
    <Dialog open>
      <DialogContent className="max-w-3xl">
        <DialogHeader data-testid="header">
          <DialogTitle>Emitir Nova NF-e</DialogTitle>
          <DialogDescription>Formulário longo</DialogDescription>
        </DialogHeader>
        <div style={{ height: 2000 }}>campos</div>
        <DialogFooter data-testid="footer">
          <button type="button">Emitir</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

describe('Dialog com formulário longo (E-131)', () => {
  it('conteúdo limita a 90vh e rola por dentro sem depender de breakpoint', () => {
    renderDialog();
    const content = screen.getByRole('dialog');
    const classes = content.className.split(/\s+/);
    expect(classes).toContain('max-h-[90vh]');
    expect(classes).toContain('overflow-y-auto');
    // nenhum sm:/md: reabre a altura
    expect(classes.some((c) => /^(sm|md|lg|xl):(max-h-none|overflow-visible)/.test(c))).toBe(false);
  });

  it('header e footer ficam fixos com fundo próprio enquanto o corpo rola', () => {
    renderDialog();
    expect(screen.getByTestId('header')).toHaveClass('sticky', 'top-0', 'z-10', 'bg-background/95');
    expect(screen.getByTestId('footer')).toHaveClass(
      'sticky',
      'bottom-0',
      'z-10',
      'bg-background/95'
    );
  });

  it('className do consumidor continua somando ao header/footer', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogHeader data-testid="h" className="pb-4">
            <DialogTitle>T</DialogTitle>
            <DialogDescription>D</DialogDescription>
          </DialogHeader>
          <DialogFooter data-testid="f" className="gap-3" />
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByTestId('h')).toHaveClass('sticky', 'pb-4');
    expect(screen.getByTestId('f')).toHaveClass('sticky', 'gap-3');
  });
});
