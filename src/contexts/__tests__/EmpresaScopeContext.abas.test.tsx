/**
 * N-188 — escopo de empresa isolado por aba: o ativo vive em sessionStorage;
 * o localStorage só semeia a primeira carga e só é gravado pela aba que trocou.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { EmpresaScopeProvider } from '../EmpresaScopeContext';
import { useEmpresaScope } from '../useEmpresaScope';

const mockUseUserEmpresas = vi.fn();
vi.mock('@/hooks/useUserEmpresas', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useUserEmpresas')>()),
  useUserEmpresas: () => mockUseUserEmpresas(),
}));

import { getCurrentEmpresaId } from '@/hooks/useUserEmpresas';

const SCOPE_KEY = 'pf:empresa-scope-v1';
const LEGACY_KEY = 'pf:current-empresa-id';

function fakeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: (i) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
}

const originalLocal = window.localStorage;
const originalSession = window.sessionStorage;
let local: Storage;

/** Aba nova: sessionStorage próprio, localStorage compartilhado. */
function novaAba() {
  Object.defineProperty(window, 'sessionStorage', { value: fakeStorage(), configurable: true });
}

let api: ReturnType<typeof useEmpresaScope>;
function Consumer() {
  api = useEmpresaScope();
  return <span data-testid="current">{api.currentEmpresaId ?? 'none'}</span>;
}

function montar() {
  return render(
    <EmpresaScopeProvider>
      <Consumer />
    </EmpresaScopeProvider>
  );
}

const scope = (s: Storage) => JSON.parse(s.getItem(SCOPE_KEY) ?? 'null');

describe('EmpresaScopeContext — escopo por aba (N-188)', () => {
  beforeEach(() => {
    local = fakeStorage();
    Object.defineProperty(window, 'localStorage', { value: local, configurable: true });
    novaAba();
    mockUseUserEmpresas.mockReturnValue({
      data: [
        { empresa_id: 'e1', is_default: true },
        { empresa_id: 'e2', is_default: false },
      ],
      isLoading: false,
    });
  });

  afterAll(() => {
    Object.defineProperty(window, 'localStorage', { value: originalLocal, configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: originalSession, configurable: true });
  });

  it('carga inicial/reconciliação grava só na aba; a troca do usuário vira semente global', () => {
    montar();
    expect(scope(sessionStorage)?.focusedId).toBe('e1');
    expect(local.getItem(SCOPE_KEY)).toBeNull();
    expect(local.getItem(LEGACY_KEY)).toBeNull();

    act(() => api.focusEmpresa('e2'));
    expect(scope(sessionStorage)).toMatchObject({ mode: 'focused', focusedId: 'e2' });
    expect(scope(local)).toMatchObject({ mode: 'focused', focusedId: 'e2' });
    expect(local.getItem(LEGACY_KEY)).toBe('e2');
    expect(sessionStorage.getItem(LEGACY_KEY)).toBe('e2');
  });

  it('aba nova herda a última escolha; depois cada aba mantém a sua', () => {
    // Aba A escolhe e2.
    const a = montar();
    act(() => api.focusEmpresa('e2'));
    const sessaoA = window.sessionStorage;
    a.unmount();

    // Aba B abre: semente global (e2) e troca para e1.
    novaAba();
    const b = montar();
    expect(screen.getByTestId('current')).toHaveTextContent('e2');
    act(() => api.focusEmpresa('e1'));
    expect(local.getItem(LEGACY_KEY)).toBe('e1');
    b.unmount();

    // Aba A recarrega: continua em e2, mesmo com a global agora em e1.
    Object.defineProperty(window, 'sessionStorage', { value: sessaoA, configurable: true });
    montar();
    expect(screen.getByTestId('current')).toHaveTextContent('e2');
    expect(getCurrentEmpresaId()).toBe('e2');
  });

  it('getCurrentEmpresaId lê a aba antes da chave global', () => {
    local.setItem(LEGACY_KEY, 'e1');
    expect(getCurrentEmpresaId()).toBe('e1');
    sessionStorage.setItem(LEGACY_KEY, 'e2');
    expect(getCurrentEmpresaId()).toBe('e2');
  });
});
