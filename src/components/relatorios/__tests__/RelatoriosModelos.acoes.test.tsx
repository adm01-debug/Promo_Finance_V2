import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { FileText, Brain } from 'lucide-react';
import { RelatoriosModelos, type ModeloRelatorio } from '../RelatoriosModelos';

vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    }
  ),
}));

const modelo = (over: Partial<ModeloRelatorio> = {}): ModeloRelatorio => ({
  id: '1',
  nome: 'DRE - Demonstrativo de Resultados',
  categoria: 'Contabil',
  icon: FileText,
  ...over,
});

describe('RelatoriosModelos - acoes do card', () => {
  it('Visualizar entrega o modelo para quem sabe abrir', async () => {
    const onAbrir = vi.fn();
    render(<RelatoriosModelos modelos={[modelo()]} onAbrir={onAbrir} />);

    await userEvent.click(screen.getByRole('button', { name: /visualizar/i }));

    expect(onAbrir).toHaveBeenCalledWith(expect.objectContaining({ id: '1' }));
  });

  it('Gerar tambem leva o modelo (o export acontece na tela de destino)', async () => {
    const onAbrir = vi.fn();
    render(<RelatoriosModelos modelos={[modelo()]} onAbrir={onAbrir} />);

    await userEvent.click(screen.getByRole('button', { name: /^gerar$/i }));

    expect(onAbrir).toHaveBeenCalledTimes(1);
  });

  it('modelo sem tela de destino ainda chega ao handler', async () => {
    const onAbrir = vi.fn();
    render(
      <RelatoriosModelos
        modelos={[modelo({ id: '11', nome: 'Mapa de Riscos', icon: Brain })]}
        onAbrir={onAbrir}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /visualizar/i }));

    expect(onAbrir.mock.calls[0][0].rota).toBeUndefined();
  });
});
