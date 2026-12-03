/**
 * N-094 - o rodapé de suporte da sidebar é um <footer>.
 * N-007 - a sidebar é controlada (sem cópia local do colapso).
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('./sidebar/SidebarNavGroups', () => ({ SidebarNavGroups: () => null }));
vi.mock('./sidebar/MobileSidebarDrawer', () => ({ MobileSidebarDrawer: () => null }));
vi.mock('./sidebar/RecentAndFavorites', () => ({ RecentAndFavorites: () => null }));
vi.mock('./sidebar/QuickCreateButton', () => ({ QuickCreateButton: () => null }));
vi.mock('./sidebar/MobileBottomNav', () => ({ MobileBottomNav: () => null }));

import { ResponsiveSidebar } from './ResponsiveSidebar';

describe('ResponsiveSidebar - rodapé (N-094)', () => {
  it('bloco de suporte fica dentro de <footer>', () => {
    render(<ResponsiveSidebar collapsed={false} onCollapseChange={() => {}} />);
    const suporte = screen.getByText('Falar com especialista');
    expect(suporte.closest('footer')).not.toBeNull();
  });
});

describe('ResponsiveSidebar - controlada (N-007)', () => {
  it('reflete o prop collapsed e só avisa a troca ao pai', () => {
    const onCollapseChange = vi.fn();
    const { rerender } = render(
      <ResponsiveSidebar collapsed onCollapseChange={onCollapseChange} />
    );
    const botao = screen.getByRole('button', { name: 'Expandir menu lateral' });
    fireEvent.click(botao);
    expect(onCollapseChange).toHaveBeenCalledWith(false);
    // Sem o pai mudar o prop, continua colapsada (não há estado próprio).
    expect(screen.getByRole('button', { name: 'Expandir menu lateral' })).toBeInTheDocument();

    rerender(<ResponsiveSidebar collapsed={false} onCollapseChange={onCollapseChange} />);
    expect(screen.getByRole('button', { name: 'Recolher menu lateral' })).toBeInTheDocument();
  });
});
