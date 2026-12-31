import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortalClientePanel } from '../PortalClientePanel';

const TOKEN = '11111111-2222-3333-4444-555555555555';

vi.mock('@/hooks/usePortalCliente', () => ({
  usePortalClienteTokens: () => ({
    data: [
      {
        id: 't1',
        token: TOKEN,
        ativo: true,
        created_at: '2026-12-01T00:00:00Z',
        expires_at: '2027-01-01T00:00:00Z',
      },
    ],
    isLoading: false,
  }),
  usePortalClienteAcessos: () => ({ data: [] }),
  useCreatePortalToken: () => ({ mutate: vi.fn(), isPending: false }),
  useRevokePortalToken: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe('PortalClientePanel', () => {
  const writeText = vi.fn();

  beforeEach(() => {
    writeText.mockReset();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  it('copia a URL completa do portal, não só o token', () => {
    render(<PortalClientePanel clienteId="c1" clienteEmail="cliente@exemplo.com" />);

    fireEvent.click(screen.getByRole('button', { name: 'Copiar link do portal' }));

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/portal/${TOKEN}`);
  });
});
