/**
 * Os cards de "Modelos" tinham dois botões sem handler: clicar em "Visualizar" ou
 * "Gerar" não abria nem baixava nada. Agora o card delega para a página, que sabe
 * a rota de cada modelo e quais modelos têm exportação real.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FileText, TrendingUp } from 'lucide-react';
import { RelatoriosModelos, type ModeloRelatorio } from '../RelatoriosModelos';

const modelos: ModeloRelatorio[] = [
  { id: '1', nome: 'DRE', categoria: 'Contábil', icon: FileText },
  { id: '2', nome: 'Fluxo de Caixa Realizado', categoria: 'Financeiro', icon: TrendingUp },
];

describe('RelatoriosModelos', () => {
  it('delega "Visualizar" com o modelo clicado', () => {
    const onVisualizar = vi.fn();
    render(<RelatoriosModelos modelos={modelos} onVisualizar={onVisualizar} />);

    fireEvent.click(screen.getByRole('button', { name: 'Visualizar DRE' }));

    expect(onVisualizar).toHaveBeenCalledTimes(1);
    expect(onVisualizar.mock.calls[0][0]).toMatchObject({ id: '1', nome: 'DRE' });
  });

  it('habilita "Gerar" apenas para os modelos com exportação', () => {
    render(
      <RelatoriosModelos
        modelos={modelos}
        onVisualizar={vi.fn()}
        onGerar={vi.fn()}
        exportaveis={['2']}
      />
    );

    expect(screen.getByRole('button', { name: 'Gerar Fluxo de Caixa Realizado' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Gerar DRE' })).toBeDisabled();
  });

  it('não deixa o botão "Gerar" clicável quando a página não passa exportador', () => {
    const onGerar = vi.fn();
    render(<RelatoriosModelos modelos={modelos} onVisualizar={vi.fn()} onGerar={onGerar} />);

    const botao = screen.getByRole('button', { name: 'Gerar DRE' });
    expect(botao).toBeDisabled();
    fireEvent.click(botao);
    expect(onGerar).not.toHaveBeenCalled();
  });

  it('sem handler de navegação o botão "Visualizar" fica desabilitado', () => {
    render(<RelatoriosModelos modelos={modelos} />);
    expect(screen.getByRole('button', { name: 'Visualizar DRE' })).toBeDisabled();
  });
});
