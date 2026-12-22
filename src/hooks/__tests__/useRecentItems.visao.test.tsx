/**
 * N-197 - o favorito guarda a visao (rota + query), nao so a rota.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const authState = vi.hoisted(() => ({ currentEmpresaId: 'e1' as string | null }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ currentEmpresaId: authState.currentEmpresaId }),
}));

import { useRecentItems } from '../useRecentItems';

let store: Record<string, string> = {};
beforeEach(() => {
  store = {};
  vi.mocked(localStorage.getItem).mockImplementation((k: string) => store[k] ?? null);
  vi.mocked(localStorage.setItem).mockImplementation((k: string, v: string) => {
    store[k] = v;
  });
  vi.mocked(localStorage.removeItem).mockImplementation((k: string) => {
    delete store[k];
  });
});

describe('favorito com visao (N-197)', () => {
  it('guarda a query atual no favorito', () => {
    const { result } = renderHook(() => useRecentItems());

    act(() =>
      result.current.toggleFavorite('/conciliacao', 'Conciliacao', '?mes=2026-11&so=divergencias')
    );

    const [fav] = result.current.favoriteItems;
    expect(fav.path).toBe('/conciliacao');
    expect(fav.to).toBe('/conciliacao?mes=2026-11&so=divergencias');
  });

  it('sem query o favorito nao ganha sufixo', () => {
    const { result } = renderHook(() => useRecentItems());
    act(() => result.current.toggleFavorite('/dre', 'DRE'));
    expect(result.current.favoriteItems[0].to).toBeUndefined();
  });

  it('o recente guarda a query e a estrela herda o mesmo caminho', () => {
    const { result } = renderHook(() => useRecentItems());

    act(() => result.current.addRecentItem('/conciliacao', 'Conciliacao', '?mes=2026-11'));
    const recente = result.current.recentItems[0];
    expect(recente.to).toBe('/conciliacao?mes=2026-11');

    act(() =>
      result.current.toggleFavorite(
        recente.path,
        recente.label,
        recente.to?.slice(recente.path.length)
      )
    );
    expect(result.current.favoriteItems[0].to).toBe('/conciliacao?mes=2026-11');
  });

  it('continua desfavoritando pela rota, mesmo com query salva', () => {
    const { result } = renderHook(() => useRecentItems());
    act(() => result.current.toggleFavorite('/conciliacao', 'Conciliacao', '?mes=2026-11'));
    expect(result.current.isFavorite('/conciliacao')).toBe(true);

    act(() => result.current.toggleFavorite('/conciliacao', 'Conciliacao'));

    expect(result.current.favoriteItems).toHaveLength(0);
    expect(result.current.isFavorite('/conciliacao')).toBe(false);
  });
});
