/**
 * N-094 - o rodapé de suporte da sidebar é um <footer>.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => false }));
vi.mock('./sidebar/SidebarNavGroups', () => ({ SidebarNavGroups: () => null }));
vi.mock('./sidebar/MobileSidebarDrawer', () => ({ MobileSidebarDrawer: () => null }));
vi.mock('./sidebar/RecentAndFavorites', () => ({ RecentAndFavorites: () => null }));
vi.mock('./sidebar/QuickCreateButton', () => ({ QuickCreateButton: () => null }));
vi.mock('./sidebar/MobileBottomNav', () => ({ MobileBottomNav: () => null }));

import { ResponsiveSidebar } from './ResponsiveSidebar';

describe('ResponsiveSidebar - rodapé (N-094)', () => {
  it('bloco de suporte fica dentro de <footer>', () => {
    render(<ResponsiveSidebar />);
    const suporte = screen.getByText('Falar com especialista');
    expect(suporte.closest('footer')).not.toBeNull();
  });
});
