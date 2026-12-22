/**
 * N-196 - Recentes e favoritos por empresa.
 * A lista de uma empresa nao pode vazar para outra, a chave antiga (global)
 * tem que ser migrada na primeira leitura e "sem empresa" cai em chave propria.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const authState = vi.hoisted(() => ({ currentEmpresaId: null as string | null }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ currentEmpresaId: authState.currentEmpresaId }),
}));

import { useRecentItems, recentesKey, favoritosKey } from '../useRecentItems';

// src/test/setup.ts mocka localStorage com vi.fn() sem estado: aqui usamos um
// mapa real por teste.
let store: Record<string, string> = {};
beforeEach(() => {
  store = {};
  authState.currentEmpresaId = null;
  vi.mocked(localStorage.getItem).mockImplementation((k: string) => store[k] ?? null);
  vi.mocked(localStorage.setItem).mockImplementation((k: string, v: string) => {
    store[k] = v;
  });
  vi.mocked(localStorage.removeItem).mockImplementation((k: string) => {
    delete store[k];
  });
});

describe('useRecentItems por empresa (N-196)', () => {
  it('usa chave propria por empresa e uma chave extra fora do escopo', () => {
    expect(recentesKey('e1')).toBe('promo-recent-items:e1');
    expect(favoritosKey('e2')).toBe('promo-favorite-items:e2');
    expect(recentesKey(null)).toBe('promo-recent-items:sem-empresa');
  });

  it('grava o recente na chave da empresa ativa', () => {
    authState.currentEmpresaId = 'e1';
    const { result } = renderHook(() => useRecentItems());

    act(() => result.current.addRecentItem('/conciliacao', 'Conciliacao'));

    expect(JSON.parse(store['promo-recent-items:e1'] ?? '[]')).toEqual([
      expect.objectContaining({ path: '/conciliacao', label: 'Conciliacao' }),
    ]);
    expect(store['promo-recent-items:sem-empresa']).toBeUndefined();
  });

  it('nao mostra os recentes da empresa anterior ao trocar de empresa', () => {
    authState.currentEmpresaId = 'e1';
    const { result, rerender } = renderHook(() => useRecentItems());
    act(() => result.current.addRecentItem('/conciliacao', 'Conciliacao'));
    expect(result.current.recentItems).toHaveLength(1);

    authState.currentEmpresaId = 'e2';
    rerender();

    expect(result.current.recentItems).toEqual([]);
  });

  it('preserva a lista antiga global migrando para a empresa ativa', () => {
    store['promo-recent-items'] = JSON.stringify([
      { path: '/dre', label: 'DRE', timestamp: 1 },
    ]);
    store['promo-favorite-items'] = JSON.stringify([{ path: '/dre', label: 'DRE' }]);
    authState.currentEmpresaId = 'e1';

    const { result } = renderHook(() => useRecentItems());
    act(() => result.current.addRecentItem('/conciliacao', 'Conciliacao'));

    // o recente novo entra na frente e o antigo e carregado junto
    expect(result.current.recentItems.map((i) => i.path)).toEqual(['/conciliacao', '/dre']);
    expect(result.current.favoriteItems.map((i) => i.path)).toEqual(['/dre']);
    expect(result.current.isFavorite('/dre')).toBe(true);
  });

  it('limpa so os recentes da empresa ativa', () => {
    authState.currentEmpresaId = 'e1';
    const { result } = renderHook(() => useRecentItems());
    act(() => result.current.addRecentItem('/dre', 'DRE'));
    store['promo-recent-items:e2'] = '[]';

    act(() => result.current.clearRecent());

    expect(store['promo-recent-items:e1']).toBeUndefined();
    expect(store['promo-recent-items:e2']).toBe('[]');
  });
});
