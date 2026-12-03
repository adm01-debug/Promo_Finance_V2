import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SCROLL_MEMORY_MAX_ENTRIES,
  SCROLL_MEMORY_STORAGE_KEY,
  __resetScrollMemoryForTests,
  getScrollPosition,
  persistScrollPositions,
  saveScrollPosition,
} from '../scrollMemory';

describe('scrollMemory (N-019)', () => {
  beforeEach(() => {
    // setup.ts troca o storage por vi.fn() sem estado: backing map por teste.
    const store: Record<string, string> = {};
    vi.mocked(sessionStorage.getItem).mockImplementation((k: string) => store[k] ?? null);
    vi.mocked(sessionStorage.setItem).mockImplementation((k: string, v: string) => {
      store[k] = String(v);
    });
    __resetScrollMemoryForTests();
  });

  it('sobrevive ao reload: persiste em sessionStorage e reidrata', () => {
    saveScrollPosition('k1', 840);
    persistScrollPositions();
    // Simula o reload da aba: memória do módulo zerada, storage mantido.
    __resetScrollMemoryForTests();
    expect(getScrollPosition('k1')).toBe(840);
  });

  it(`limita a ${SCROLL_MEMORY_MAX_ENTRIES} keys, descartando a menos recente`, () => {
    for (let i = 0; i < SCROLL_MEMORY_MAX_ENTRIES + 5; i++) saveScrollPosition(`k${i}`, i);
    // k5 foi tocada de novo: vira a mais recente e não é podada.
    saveScrollPosition('k5', 555);
    saveScrollPosition('novo', 1);
    persistScrollPositions();
    const stored = JSON.parse(sessionStorage.getItem(SCROLL_MEMORY_STORAGE_KEY) ?? '[]');
    expect(stored).toHaveLength(SCROLL_MEMORY_MAX_ENTRIES);
    expect(getScrollPosition('k0')).toBeUndefined();
    expect(getScrollPosition('k6')).toBeUndefined();
    expect(getScrollPosition('k5')).toBe(555);
    expect(getScrollPosition('novo')).toBe(1);
  });

  it('ignora storage corrompido sem quebrar', () => {
    sessionStorage.setItem(SCROLL_MEMORY_STORAGE_KEY, '{nao-json');
    expect(getScrollPosition('x')).toBeUndefined();
    saveScrollPosition('x', 10);
    expect(getScrollPosition('x')).toBe(10);
  });
});
