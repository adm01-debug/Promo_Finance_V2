import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { recordNavEntry, resetNavStack } from '@/lib/navigation';
import { registerUnsavedGuard } from '@/lib/unsaved-guard';

const telemetria = vi.hoisted(() => ({
  addBreadcrumb: vi.fn(),
  reportNavEvent: vi.fn(),
}));
vi.mock('@/lib/telemetry', () => ({
  addBreadcrumb: telemetria.addBreadcrumb,
  reportNavEvent: telemetria.reportNavEvent,
}));

import { useSmartBack } from '../useSmartBack';

function Harness() {
  const { goBack } = useSmartBack('button');
  const { pathname } = useLocation();
  return (
    <div>
      <span data-testid="loc">{pathname}</span>
      <button onClick={goBack}>voltar</button>
    </div>
  );
}

function renderizar(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <Harness />
    </MemoryRouter>
  );
}

describe('useSmartBack — evento nav_back (N-152)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetNavStack();
  });
  afterEach(() => {
    registerUnsavedGuard(null);
  });

  it('emite nav_back in_app quando usa a pilha interna', () => {
    recordNavEntry({ key: 'a', pathname: '/', search: '' }, 'PUSH');
    recordNavEntry({ key: 'b', pathname: '/contas-pagar', search: '' }, 'PUSH');
    recordNavEntry({ key: 'c', pathname: '/contas-receber', search: '' }, 'PUSH');
    renderizar('/contas-receber');
    fireEvent.click(screen.getByRole('button', { name: 'voltar' }));
    const payload = { from: '/contas-receber', to: '/contas-pagar', method: 'button', inApp: true };
    expect(telemetria.reportNavEvent).toHaveBeenCalledWith('nav_back', payload);
    expect(telemetria.addBreadcrumb).toHaveBeenCalledWith('nav_back', payload);
  });

  it('emite nav_back para a rota-pai quando nao ha historico interno', () => {
    renderizar('/usuarios');
    fireEvent.click(screen.getByRole('button', { name: 'voltar' }));
    const payload = { from: '/usuarios', to: '/configuracoes', method: 'button', inApp: false };
    expect(telemetria.reportNavEvent).toHaveBeenCalledWith('nav_back', payload);
    expect(screen.getByTestId('loc')).toHaveTextContent('/configuracoes');
  });
});
