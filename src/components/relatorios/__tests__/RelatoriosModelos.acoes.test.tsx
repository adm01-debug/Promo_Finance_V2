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
  it('Visualizar entrega o modelo (com a rota) para quem sabe abrir', async () => {
    const onVisualizar = vi.fn();
    render(
      <RelatoriosModelos modelos={[modelo({ rota: '/fluxo-caixa' })]} onVisualizar={onVisualizar} />
    );

    await userEvent.click(screen.getByRole('button', { name: /visualizar dre/i }));

    expect(onVisualizar).toHaveBeenCalledWith(
      expect.objectContaining({ id: '1', rota: '/fluxo-caixa' })
    );
  });

  it('Gerar so chama o exportador quando o modelo esta na lista de exportaveis', async () => {
    const onGerar = vi.fn();
    render(
      <RelatoriosModelos
        modelos={[modelo()]}
        onVisualizar={vi.fn()}
        onGerar={onGerar}
        exportaveis={['1']}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /gerar dre/i }));

    expect(onGerar).toHaveBeenCalledTimes(1);
  });

  it('modelo sem tela de destino ainda chega ao handler', async () => {
    const onVisualizar = vi.fn();
    render(
      <RelatoriosModelos
        modelos={[modelo({ id: '11', nome: 'Mapa de Riscos', icon: Brain })]}
        onVisualizar={onVisualizar}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /visualizar mapa de riscos/i }));

    expect(onVisualizar.mock.calls[0][0].rota).toBeUndefined();
  });
});
