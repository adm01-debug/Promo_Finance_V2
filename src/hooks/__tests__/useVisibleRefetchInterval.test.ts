/**
 * N-195 - polling para com a aba em segundo plano e volta ao reaparecer.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useVisibleRefetchInterval } from '../useVisibleRefetchInterval';

function esconder(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => (hidden ? 'hidden' : 'visible'),
  });
  document.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => esconder(false));

describe('useVisibleRefetchInterval (N-195)', () => {
  it('devolve o intervalo com a aba visivel', () => {
    esconder(false);
    const { result } = renderHook(() => useVisibleRefetchInterval(15_000));
    expect(result.current).toBe(15_000);
  });

  it('devolve false com a aba escondida e retoma ao voltar', () => {
    esconder(false);
    const { result } = renderHook(() => useVisibleRefetchInterval(15_000));

    act(() => esconder(true));
    expect(result.current).toBe(false);

    act(() => esconder(false));
    expect(result.current).toBe(15_000);
  });

  it('respeita intervalo false como entrada', () => {
    esconder(false);
    const { result } = renderHook(() => useVisibleRefetchInterval(false));
    expect(result.current).toBe(false);
  });
});
