import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OfflineBanner } from '../OfflineBanner';

const rede = vi.hoisted(() => ({ isOnline: false }));
const fila = vi.hoisted(() => ({ pendentes: 0 }));

vi.mock('@/hooks/useNetworkStatus', () => ({ useNetworkStatus: () => rede }));
vi.mock('@/hooks/useOfflineSync', () => ({
  useOfflineSync: () => ({ ...fila, sincronizando: false, sincronizar: vi.fn() }),
}));
vi.mock('@/lib/sound-feedback', () => ({
  sounds: { warning: vi.fn(), success: vi.fn(), click: vi.fn() },
}));

describe('OfflineBanner (E009)', () => {
  it('sem conexão, não promete sincronizar o que a fila não guarda', () => {
    rede.isOnline = false;
    render(<OfflineBanner />);

    expect(
      screen.getByText(/só a criação e a exclusão de metas ficam na fila/)
    ).toBeInTheDocument();
    expect(screen.queryByText(/serão sincronizadas/)).not.toBeInTheDocument();
  });

  it('ao reconectar com pendências, não diz que sincronizou', () => {
    rede.isOnline = false;
    fila.pendentes = 2;
    const { rerender } = render(<OfflineBanner />);

    rede.isOnline = true;
    rerender(<OfflineBanner />);

    expect(screen.getByText('2 pendentes de envio')).toBeInTheDocument();
    expect(screen.queryByText('Alterações sincronizadas.')).not.toBeInTheDocument();
  });
});
