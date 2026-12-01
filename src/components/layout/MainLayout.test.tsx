/**
 * N-097 - ordem do DOM (= ordem de Tab) do shell: SkipLinks → header → nav →
 * main → overlays (banners, tours, indicadores).
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { mocks, marca } = vi.hoisted(() => ({
  mocks: { isMobile: false },
  marca: (id: string) => () => <div data-testid={id} />,
}));

vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => mocks.isMobile }));
vi.mock('@/hooks/useSwipeBack', () => ({ useSwipeBack: () => undefined }));
vi.mock('@/hooks/useKeyboardNavigation', () => ({ useKeyboardNavigation: () => undefined }));
vi.mock('@/hooks/useFinancialAlerts', () => ({ useFinancialAlerts: () => undefined }));
vi.mock('@/components/accessibility/SkipLinks', () => ({ SkipLinks: marca('skiplinks') }));
vi.mock('./Header', () => ({ Header: marca('header') }));
vi.mock('./MobileHeader', () => ({ MobileHeader: marca('header') }));
vi.mock('./ResponsiveSidebar', () => ({ ResponsiveSidebar: marca('nav') }));
vi.mock('./sidebar/MobileSidebarDrawer', () => ({ MobileSidebarDrawer: () => null }));
vi.mock('./sidebar/MobileBottomNav', () => ({ MobileBottomNav: marca('bottom-nav') }));
vi.mock('@/components/pwa/PWAInstallBanner', () => ({ PWAInstallBanner: marca('pwa-banner') }));
vi.mock('@/components/onboarding/GuidedTour', () => ({ GuidedTour: marca('guided-tour') }));
vi.mock('@/components/onboarding/OnboardingTour', () => ({
  OnboardingTour: marca('onboarding-tour'),
}));
vi.mock('@/components/offline/OfflineBanner', () => ({ OfflineBanner: marca('offline-banner') }));
vi.mock('@/components/pwa/InstallPWA', () => ({ InstallPWA: marca('install-pwa') }));
vi.mock('@/components/ui/network-status-indicator', () => ({
  NetworkStatusIndicator: marca('network-status'),
}));
vi.mock('@/components/copilot/CopilotGlobalFloat', () => ({
  CopilotGlobalFloat: marca('copilot'),
}));
vi.mock('@/components/onboarding/OnboardingChecklist', () => ({ OnboardingChecklist: () => null }));
vi.mock('@/components/navigation/ContextualBreadcrumbs', () => ({
  ContextualBreadcrumbs: () => null,
}));
vi.mock('./PageTransition', () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { MainLayout } from './MainLayout';

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={['/contas-pagar']}>
      <MainLayout>
        <p>conteudo</p>
      </MainLayout>
    </MemoryRouter>
  );
}

const antes = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

const OVERLAYS = [
  'pwa-banner',
  'guided-tour',
  'onboarding-tour',
  'offline-banner',
  'install-pwa',
  'network-status',
  'copilot',
];

describe('MainLayout - ordem de tabulação (N-097)', () => {
  it.each([false, true])('isMobile=%s: SkipLinks → header → nav → main → overlays', (mobile) => {
    mocks.isMobile = mobile;
    renderLayout();
    const skip = screen.getByTestId('skiplinks');
    const header = screen.getByTestId('header');
    const nav = screen.getByTestId(mobile ? 'bottom-nav' : 'nav');
    const main = screen.getByRole('main');

    expect(antes(skip, header)).toBe(true);
    expect(antes(header, main)).toBe(true);
    if (!mobile) expect(antes(nav, main)).toBe(true);
    if (!mobile) expect(antes(header, nav)).toBe(true);
    for (const id of OVERLAYS) {
      expect(antes(main, screen.getByTestId(id))).toBe(true);
    }
  });
});
