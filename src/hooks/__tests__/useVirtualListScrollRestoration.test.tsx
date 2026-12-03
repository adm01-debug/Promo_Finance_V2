import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import { useVirtualListScrollRestoration } from '../useVirtualListScrollRestoration';
import { __resetScrollMemoryForTests, persistScrollPositions } from '@/lib/scrollMemory';

let nav: NavigateFunction;
let onRows: (r: { startIndex: number }) => void;
const scrollToRow = vi.fn();
const listRef = { current: { scrollToRow } };

function NavCapture() {
  nav = useNavigate();
  return null;
}

function Lista({ rowCount }: { rowCount: number }) {
  onRows = useVirtualListScrollRestoration('movimentacoes', listRef, rowCount);
  return null;
}

function setup(rowCount = 500) {
  render(
    <MemoryRouter initialEntries={['/movimentacoes']}>
      <NavCapture />
      <Routes>
        <Route path="/movimentacoes" element={<Lista rowCount={rowCount} />} />
        <Route path="/detalhe" element={null} />
      </Routes>
    </MemoryRouter>
  );
}

describe('useVirtualListScrollRestoration (N-020)', () => {
  beforeEach(() => {
    const store: Record<string, string> = {};
    vi.mocked(sessionStorage.getItem).mockImplementation((k: string) => store[k] ?? null);
    vi.mocked(sessionStorage.setItem).mockImplementation((k: string, v: string) => {
      store[k] = String(v);
    });
    __resetScrollMemoryForTests();
    scrollToRow.mockClear();
  });

  it('Voltar do detalhe devolve a lista ao primeiro índice visível salvo', () => {
    setup();
    expect(scrollToRow).not.toHaveBeenCalled();
    act(() => onRows({ startIndex: 240 }));
    act(() => nav('/detalhe'));
    act(() => nav(-1));
    expect(scrollToRow).toHaveBeenCalledWith({ index: 240, align: 'start' });
  });

  it('o render inicial (índice 0) não apaga o índice salvo antes de restaurar, mesmo após reload', () => {
    setup();
    act(() => onRows({ startIndex: 120 }));
    act(() => nav('/detalhe'));
    persistScrollPositions();
    __resetScrollMemoryForTests(); // reload: só sessionStorage
    act(() => nav(-1));
    // A lista remonta e reporta o índice 0 antes do efeito de restauração.
    act(() => onRows({ startIndex: 0 }));
    expect(scrollToRow).toHaveBeenCalledWith({ index: 120, align: 'start' });
  });

  it('navegação nova (PUSH) não restaura', () => {
    setup();
    act(() => onRows({ startIndex: 80 }));
    act(() => nav('/detalhe'));
    act(() => nav('/movimentacoes'));
    expect(scrollToRow).not.toHaveBeenCalled();
  });
});
