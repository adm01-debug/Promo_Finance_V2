import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useSincronizarPreferenciasRegionais } from '../usePreferenciasSistema';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));

// O setup global mocka `localStorage` descartando valores; aqui interessa o
// round-trip real do espelho que `formatters.ts` lê.
function storageEmMemoria(): Storage {
  const dados = new Map<string, string>();
  return {
    getItem: (k: string) => (dados.has(k) ? (dados.get(k) as string) : null),
    setItem: (k: string, v: string) => void dados.set(k, String(v)),
    removeItem: (k: string) => void dados.delete(k),
    clear: () => dados.clear(),
    key: (i: number) => Array.from(dados.keys())[i] ?? null,
    get length() {
      return dados.size;
    },
  } as Storage;
}

beforeEach(() => {
  vi.stubGlobal('localStorage', storageEmMemoria());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useSincronizarPreferenciasRegionais', () => {
  it('espelha formato de data e fuso para os formatadores síncronos', () => {
    renderHook(() =>
      useSincronizarPreferenciasRegionais({
        formatoData: 'yyyy-MM-dd',
        fusoHorario: 'America/Manaus',
      })
    );
    expect(JSON.parse(localStorage.getItem('promo:regional') || '{}')).toEqual({
      formatoData: 'yyyy-MM-dd',
      fusoHorario: 'America/Manaus',
    });
  });

  it('não explode quando o storage está indisponível', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() =>
      renderHook(() => useSincronizarPreferenciasRegionais({ formatoData: 'dd/MM/yyyy' }))
    ).not.toThrow();
    spy.mockRestore();
  });
});
