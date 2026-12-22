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
  it('Visualizar entrega o modelo para quem sabe abrir a tela', async () => {
    const onVisualizar = vi.fn();
    render(<RelatoriosModelos modelos={[modelo()]} onVisualizar={onVisualizar} />);

    await userEvent.click(screen.getByRole('button', { name: /visualizar/i }));

    expect(onVisualizar).toHaveBeenCalledWith(expect.objectContaining({ id: '1' }));
  });

  it('Gerar fica desabilitado quando o modelo nao tem exportador proprio', () => {
    render(<RelatoriosModelos modelos={[modelo()]} onVisualizar={vi.fn()} />);

    expect(screen.getByRole('button', { name: /gerar/i })).toBeDisabled();
  });

  it('Gerar exporta quando o modelo esta na lista de exportaveis', async () => {
    const onGerar = vi.fn();
    render(
      <RelatoriosModelos
        modelos={[modelo()]}
        onVisualizar={vi.fn()}
        onGerar={onGerar}
        exportaveis={['1']}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /gerar/i }));

    expect(onGerar).toHaveBeenCalledWith(expect.objectContaining({ id: '1' }));
  });

  it('Gerar continua bloqueado para modelo fora de exportaveis', () => {
    render(
      <RelatoriosModelos
        modelos={[modelo({ id: '11', nome: 'Mapa de Riscos', icon: Brain })]}
        onVisualizar={vi.fn()}
        onGerar={vi.fn()}
        exportaveis={['1']}
      />
    );

    expect(screen.getByRole('button', { name: /gerar/i })).toBeDisabled();
  });

  it('modelo sem tela de destino ainda chega ao handler com rota indefinida', async () => {
    const onVisualizar = vi.fn();
    render(
      <RelatoriosModelos
        modelos={[modelo({ id: '11', nome: 'Mapa de Riscos', icon: Brain })]}
        onVisualizar={onVisualizar}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /visualizar/i }));

    expect(onVisualizar.mock.calls[0][0].rota).toBeUndefined();
  });
});
