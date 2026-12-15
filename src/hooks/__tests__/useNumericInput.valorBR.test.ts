import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useNumericInput } from '@/hooks/useDebounce';

describe('useNumericInput — valor em formato BR (E-024)', () => {
  it('"1.234,56" → 1234.56', () => {
    const { result } = renderHook(() => useNumericInput(0));
    act(() => result.current.setValue('1.234,56'));
    expect(result.current.numericValue).toBe(1234.56);
  });

  it('mantém ponto decimal e entrada inválida como 0', () => {
    const { result } = renderHook(() => useNumericInput(0));
    act(() => result.current.setValue('12.5'));
    expect(result.current.numericValue).toBe(12.5);
    act(() => result.current.setValue('abc'));
    expect(result.current.numericValue).toBe(0);
  });
});
