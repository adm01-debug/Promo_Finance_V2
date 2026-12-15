import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  useDebounce,
  useDebouncedCallback,
  useThrottledCallback,
  useSearchInput,
  useTypingDetection,
  useWindowSize,
  useScrollPosition,
  useNumericInput,
} from '../useDebounce';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDebounce', () => {
  it('devolve o valor inicial de imediato', () => {
    const { result } = renderHook(() => useDebounce('a'));
    expect(result.current).toBe('a');
  });

  it('só propaga o novo valor depois do delay', () => {
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), {
      initialProps: { v: 'a' },
    });
    rerender({ v: 'b' });
    expect(result.current).toBe('a');
    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe('a');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('b');
  });

  it('digitação contínua reinicia a contagem: só o último valor chega', () => {
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), {
      initialProps: { v: '' },
    });
    for (const v of ['a', 'ab', 'abc']) {
      rerender({ v });
      act(() => vi.advanceTimersByTime(200));
    }
    expect(result.current).toBe('');
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe('abc');
  });

  it('usa 300 ms quando o delay não é informado', () => {
    const { result, rerender } = renderHook(({ v }) => useDebounce(v), {
      initialProps: { v: 1 },
    });
    rerender({ v: 2 });
    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe(1);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(2);
  });

  it('funciona com objeto e preserva a identidade do valor entregue', () => {
    const obj = { a: 1 };
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 10), {
      initialProps: { v: { a: 0 } },
    });
    rerender({ v: obj });
    act(() => vi.advanceTimersByTime(10));
    expect(result.current).toBe(obj);
  });
});

describe('useDebouncedCallback', () => {
  it('chama o callback uma vez, com os últimos argumentos', () => {
    const fn = vi.fn();
    const { result } = renderHook(() => useDebouncedCallback(fn, 200));
    act(() => {
      result.current('a');
      result.current('b');
      result.current('c');
    });
    expect(fn).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(200));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('c');
  });

  it('usa sempre a versão mais recente do callback', () => {
    const primeiro = vi.fn();
    const segundo = vi.fn();
    const { result, rerender } = renderHook(({ cb }) => useDebouncedCallback(cb, 100), {
      initialProps: { cb: primeiro as (...a: unknown[]) => unknown },
    });
    act(() => result.current('x'));
    rerender({ cb: segundo as (...a: unknown[]) => unknown });
    act(() => vi.advanceTimersByTime(100));
    expect(primeiro).not.toHaveBeenCalled();
    expect(segundo).toHaveBeenCalledWith('x');
  });

  it('a referência do callback é estável enquanto o delay não muda', () => {
    const { result, rerender } = renderHook(({ d }) => useDebouncedCallback(vi.fn(), d), {
      initialProps: { d: 100 },
    });
    const primeiro = result.current;
    rerender({ d: 100 });
    expect(result.current).toBe(primeiro);
    rerender({ d: 200 });
    expect(result.current).not.toBe(primeiro);
  });

  it('desmontar cancela a chamada pendente', () => {
    const fn = vi.fn();
    const { result, unmount } = renderHook(() => useDebouncedCallback(fn, 100));
    act(() => result.current('x'));
    unmount();
    act(() => vi.advanceTimersByTime(500));
    expect(fn).not.toHaveBeenCalled();
  });

  it('usa 300 ms de default', () => {
    const fn = vi.fn();
    const { result } = renderHook(() => useDebouncedCallback(fn));
    act(() => result.current());
    act(() => vi.advanceTimersByTime(299));
    expect(fn).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('useThrottledCallback', () => {
  it('a primeira chamada executa na hora', () => {
    const fn = vi.fn();
    const { result } = renderHook(() => useThrottledCallback(fn, 100));
    act(() => result.current('a'));
    expect(fn).toHaveBeenCalledWith('a');
  });

  it('chamadas dentro do intervalo são agrupadas no fim do período', () => {
    const fn = vi.fn();
    const { result } = renderHook(() => useThrottledCallback(fn, 100));
    act(() => result.current('a'));
    act(() => {
      vi.advanceTimersByTime(30);
      result.current('b');
      result.current('c');
    });
    expect(fn).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(70));
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith('c');
  });

  it('passado o intervalo, volta a executar na hora', () => {
    const fn = vi.fn();
    const { result } = renderHook(() => useThrottledCallback(fn, 100));
    act(() => result.current('a'));
    act(() => vi.advanceTimersByTime(150));
    act(() => result.current('b'));
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith('b');
  });

  it('usa a versão mais recente do callback e cancela no unmount', () => {
    const primeiro = vi.fn();
    const segundo = vi.fn();
    const { result, rerender, unmount } = renderHook(({ cb }) => useThrottledCallback(cb, 100), {
      initialProps: { cb: primeiro as (...a: unknown[]) => unknown },
    });
    act(() => result.current('1'));
    expect(primeiro).toHaveBeenCalledTimes(1);
    act(() => result.current('2'));
    rerender({ cb: segundo as (...a: unknown[]) => unknown });
    act(() => vi.advanceTimersByTime(100));
    expect(segundo).toHaveBeenCalledWith('2');

    act(() => result.current('3'));
    unmount();
    const antes = segundo.mock.calls.length;
    act(() => vi.advanceTimersByTime(500));
    expect(segundo.mock.calls.length).toBe(antes);
  });

  it('usa 300 ms de default', () => {
    const fn = vi.fn();
    const { result } = renderHook(() => useThrottledCallback(fn));
    act(() => result.current());
    act(() => {
      vi.advanceTimersByTime(10);
      result.current();
    });
    expect(fn).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(290));
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe('useSearchInput', () => {
  it('começa vazio e sem busca em andamento', () => {
    const { result } = renderHook(() => useSearchInput());
    expect(result.current.value).toBe('');
    expect(result.current.debouncedValue).toBe('');
    expect(result.current.isSearching).toBe(false);
  });

  it('respeita o valor inicial informado', () => {
    const { result } = renderHook(() => useSearchInput('acme'));
    expect(result.current.value).toBe('acme');
    expect(result.current.debouncedValue).toBe('acme');
  });

  it('marca isSearching enquanto o debounce não fecha', () => {
    const { result } = renderHook(() => useSearchInput('', 300));
    act(() => result.current.setValue('ac'));
    expect(result.current.isSearching).toBe(true);
    expect(result.current.debouncedValue).toBe('');
    act(() => vi.advanceTimersByTime(300));
    expect(result.current.isSearching).toBe(false);
    expect(result.current.debouncedValue).toBe('ac');
  });

  it('clear zera o campo', () => {
    const { result } = renderHook(() => useSearchInput('acme', 100));
    act(() => result.current.clear());
    expect(result.current.value).toBe('');
    act(() => vi.advanceTimersByTime(100));
    expect(result.current.debouncedValue).toBe('');
  });
});

describe('useTypingDetection', () => {
  it('começa sem digitação', () => {
    const { result } = renderHook(() => useTypingDetection());
    expect(result.current.isTyping).toBe(false);
  });

  it('liga ao teclar e desliga depois do silêncio', () => {
    const { result } = renderHook(() => useTypingDetection(1000));
    act(() => result.current.onKeyPress());
    expect(result.current.isTyping).toBe(true);
    act(() => vi.advanceTimersByTime(999));
    expect(result.current.isTyping).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.isTyping).toBe(false);
  });

  it('cada tecla reinicia a contagem', () => {
    const { result } = renderHook(() => useTypingDetection(500));
    act(() => result.current.onKeyPress());
    act(() => {
      vi.advanceTimersByTime(400);
      result.current.onKeyPress();
    });
    act(() => vi.advanceTimersByTime(400));
    expect(result.current.isTyping).toBe(true);
    act(() => vi.advanceTimersByTime(100));
    expect(result.current.isTyping).toBe(false);
  });

  it('desmontar limpa o timer pendente', () => {
    const { result, unmount } = renderHook(() => useTypingDetection(500));
    act(() => result.current.onKeyPress());
    expect(() => {
      unmount();
      vi.advanceTimersByTime(1000);
    }).not.toThrow();
  });
});

describe('useWindowSize', () => {
  it('lê o tamanho atual da janela', () => {
    const { result } = renderHook(() => useWindowSize());
    expect(result.current).toEqual({ width: window.innerWidth, height: window.innerHeight });
  });

  it('atualiza no resize, com throttle', () => {
    const { result } = renderHook(() => useWindowSize(100));
    act(() => {
      window.innerWidth = 800;
      window.innerHeight = 600;
      window.dispatchEvent(new Event('resize'));
    });
    expect(result.current).toEqual({ width: 800, height: 600 });

    act(() => {
      window.innerWidth = 1024;
      window.dispatchEvent(new Event('resize'));
    });
    // dentro do intervalo: ainda não aplicou
    expect(result.current.width).toBe(800);
    act(() => vi.advanceTimersByTime(100));
    expect(result.current.width).toBe(1024);
  });

  it('remove o listener ao desmontar', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() => useWindowSize());
    unmount();
    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
  });
});

describe('useScrollPosition', () => {
  afterEach(() => {
    window.scrollX = 0;
    window.scrollY = 0;
  });

  it('começa na origem e sem direção', () => {
    const { result } = renderHook(() => useScrollPosition());
    expect(result.current).toEqual({ x: 0, y: 0, direction: null });
  });

  it('detecta descida, subida e posição igual', () => {
    const { result } = renderHook(() => useScrollPosition(100));

    act(() => {
      window.scrollY = 200;
      window.dispatchEvent(new Event('scroll'));
    });
    expect(result.current).toMatchObject({ y: 200, direction: 'down' });

    act(() => {
      vi.advanceTimersByTime(100);
      window.scrollY = 50;
      window.dispatchEvent(new Event('scroll'));
    });
    expect(result.current).toMatchObject({ y: 50, direction: 'up' });

    act(() => {
      vi.advanceTimersByTime(100);
      window.dispatchEvent(new Event('scroll'));
    });
    expect(result.current.direction).toBeNull();
  });

  it('remove o listener ao desmontar', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() => useScrollPosition());
    unmount();
    expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
  });
});

describe('useNumericInput', () => {
  it('começa com o valor inicial em texto e número', () => {
    const { result } = renderHook(() => useNumericInput(10));
    expect(result.current.value).toBe('10');
    expect(result.current.numericValue).toBe(10);
    expect(result.current.debouncedValue).toBe(10);
    expect(result.current.isValid).toBe(true);
  });

  it('interpreta o formato brasileiro', () => {
    const { result } = renderHook(() => useNumericInput(0));
    act(() => result.current.setValue('1.234,56'));
    expect(result.current.numericValue).toBeCloseTo(1234.56, 2);
  });

  it('descarta qualquer caractere que não seja dígito, vírgula, ponto ou sinal', () => {
    const { result } = renderHook(() => useNumericInput(0));
    act(() => result.current.setValue('R$ 1.5a0b0'));
    expect(result.current.value).toBe('1.500');
  });

  it('valida contra min e max', () => {
    const { result } = renderHook(() => useNumericInput(5, { min: 10, max: 20 }));
    expect(result.current.isValid).toBe(false);
    act(() => result.current.setValue('15'));
    expect(result.current.isValid).toBe(true);
    act(() => result.current.setValue('25'));
    expect(result.current.isValid).toBe(false);
  });

  it('sem min/max qualquer número é válido', () => {
    const { result } = renderHook(() => useNumericInput(-999));
    expect(result.current.isValid).toBe(true);
  });

  it('o valor debounced acompanha depois do delay', () => {
    const { result } = renderHook(() => useNumericInput(0, { delay: 400 }));
    act(() => result.current.setValue('42'));
    expect(result.current.numericValue).toBe(42);
    expect(result.current.debouncedValue).toBe(0);
    act(() => vi.advanceTimersByTime(400));
    expect(result.current.debouncedValue).toBe(42);
  });
});
