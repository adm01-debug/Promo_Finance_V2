/**
 * A aba "Eventos" da Central de Segurança só existe para admin global (mesmo
 * critério da policy de SELECT de security_audit_logs) e é alcançável por
 * ?tab=eventos.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Seguranca from '../Seguranca';

const mocks = vi.hoisted(() => ({
  auth: { isAdmin: true, isAdminGlobal: true },
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mocks.auth }));
vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
}));
vi.mock('@/components/auth/MFASettings', () => ({ MFASettings: () => <div>mfa</div> }));
vi.mock('@/components/security/RateLimitDashboard', () => ({ RateLimitDashboard: () => null }));
vi.mock('@/components/configuracoes/SecuritySettings', () => ({ SecuritySettings: () => null }));
vi.mock('@/components/security/KnownDevicesPanel', () => ({ KnownDevicesPanel: () => null }));
vi.mock('@/components/security/GeoRestrictionPanel', () => ({ GeoRestrictionPanel: () => null }));
vi.mock('@/components/auth/PermissionGate', () => ({
  PermissionGate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/security/EventosSegurancaTab', () => ({
  EventosSegurancaTab: () => <div>painel-eventos</div>,
}));

const renderizar = (url = '/seguranca') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Seguranca />
    </MemoryRouter>
  );

beforeEach(() => {
  mocks.auth = { isAdmin: true, isAdminGlobal: true };
});

describe('Seguranca: aba Eventos', () => {
  it('admin global vê a aba e abre o painel ao clicar', async () => {
    const user = userEvent.setup();
    renderizar();
    await user.click(screen.getByRole('tab', { name: /Eventos/ }));
    expect(await screen.findByText('painel-eventos')).toBeInTheDocument();
  });

  it('deep-link ?tab=eventos abre o painel para admin global', async () => {
    renderizar('/seguranca?tab=eventos');
    expect(await screen.findByText('painel-eventos')).toBeInTheDocument();
  });

  it('admin só de empresa (não global) não vê a aba nem o painel, mesmo por deep-link', () => {
    mocks.auth = { isAdmin: true, isAdminGlobal: false };
    renderizar('/seguranca?tab=eventos');
    expect(screen.queryByRole('tab', { name: /Eventos/ })).not.toBeInTheDocument();
    expect(screen.queryByText('painel-eventos')).not.toBeInTheDocument();
  });

  it('usuário comum não vê a aba', () => {
    mocks.auth = { isAdmin: false, isAdminGlobal: false };
    renderizar();
    expect(screen.queryByRole('tab', { name: /Eventos/ })).not.toBeInTheDocument();
  });
});
