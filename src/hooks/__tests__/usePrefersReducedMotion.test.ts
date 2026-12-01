import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePrefersReducedMotion } from '../usePrefersReducedMotion';

function mockMatchMedia(inicial: boolean) {
  let matches = inicial;
  const ouvintes = new Set<() => void>();
  vi.spyOn(window, 'matchMedia').mockImplementation(
    () =>
      ({
        get matches() {
          return matches;
        },
        addEventListener: (_: string, cb: () => void) => ouvintes.add(cb),
        removeEventListener: (_: string, cb: () => void) => ouvintes.delete(cb),
      }) as unknown as MediaQueryList
  );
  return (novo: boolean) => {
    matches = novo;
    ouvintes.forEach((cb) => cb());
  };
}

describe('usePrefersReducedMotion', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lê a preferência atual', () => {
    mockMatchMedia(true);
    expect(renderHook(() => usePrefersReducedMotion()).result.current).toBe(true);
  });

  it('reage à troca da preferência com o componente já montado', () => {
    const mudar = mockMatchMedia(false);
    const { result } = renderHook(() => usePrefersReducedMotion());
    expect(result.current).toBe(false);
    act(() => mudar(true));
    expect(result.current).toBe(true);
    act(() => mudar(false));
    expect(result.current).toBe(false);
  });
});
