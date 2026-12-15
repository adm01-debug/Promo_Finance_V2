import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import {
  conciliacaoFiltersStorageKey,
  useFiltrosConciliacaoPersistidos,
} from '../useConciliacaoPageState';
import { INITIAL_FILTERS } from '@/components/conciliacao/conciliacaoFiltersState';

let store: Record<string, string>;
let nav: NavigateFunction;
let api: ReturnType<typeof useFiltrosConciliacaoPersistidos>;

function Probe({ empresaId }: { empresaId: string | null }) {
  api = useFiltrosConciliacaoPersistidos(empresaId);
  nav = useNavigate();
  const { search } = useLocation();
  return <span data-testid="search">{search}</span>;
}

function setup(initial = '/conciliacao', empresaId: string | null = 'emp-a') {
  const utils = render(
    <MemoryRouter initialEntries={[initial]}>
      <Probe empresaId={empresaId} />
    </MemoryRouter>
  );
  return {
    rerender: (id: string | null) =>
      utils.rerender(
        <MemoryRouter initialEntries={[initial]}>
          <Probe empresaId={id} />
        </MemoryRouter>
      ),
  };
}

const search = () => screen.getByTestId('search').textContent;

describe('useFiltrosConciliacaoPersistidos (N-022)', () => {
  beforeEach(() => {
    store = {};
    vi.mocked(localStorage.getItem).mockImplementation((k: string) => store[k] ?? null);
    vi.mocked(localStorage.setItem).mockImplementation((k: string, v: string) => {
      store[k] = String(v);
    });
  });

  it('lê os filtros da URL (link compartilhado) e ignora enum inválido', () => {
    setup('/conciliacao?de=2025-01-01&tipo=debito&ia=xyz&cc=cc-9');
    expect(api[0]).toEqual({
      ...INITIAL_FILTERS,
      periodoInicio: '2025-01-01',
      tipo: 'debito',
      centroCustoId: 'cc-9',
    });
  });

  it('aplicar filtro grava na URL (sem os defaults) e Voltar restaura o anterior', () => {
    setup('/conciliacao?tab=pendentes');
    act(() => api[1]({ ...INITIAL_FILTERS, tipo: 'credito', valorMin: '100' }));
    expect(search()).toBe('?tab=pendentes&vmin=100&tipo=credito');
    act(() => api[1]((f) => ({ ...f, tipo: 'todos' })));
    expect(search()).toBe('?tab=pendentes&vmin=100');
    act(() => nav(-1));
    expect(api[0].tipo).toBe('credito');
  });

  it('localStorage, escopado por empresa, só semeia a URL vazia', () => {
    store[conciliacaoFiltersStorageKey('emp-a')] = JSON.stringify({
      ...INITIAL_FILTERS,
      confiancaIA: 'alta',
    });
    setup('/conciliacao', 'emp-a');
    expect(api[0].confiancaIA).toBe('alta');
    expect(search()).toBe('?ia=alta');
  });

  it('URL com filtro prevalece sobre a semente salva', () => {
    store[conciliacaoFiltersStorageKey('emp-a')] = JSON.stringify({
      ...INITIAL_FILTERS,
      confiancaIA: 'alta',
    });
    setup('/conciliacao?tipo=debito', 'emp-a');
    expect(api[0]).toEqual({ ...INITIAL_FILTERS, tipo: 'debito' });
  });

  it('filtro de uma empresa não vaza para outra', () => {
    const { rerender } = setup('/conciliacao', 'emp-a');
    act(() => api[1]({ ...INITIAL_FILTERS, tipo: 'debito' }));
    expect(store[conciliacaoFiltersStorageKey('emp-a')]).toContain('"tipo":"debito"');
    act(() => rerender('emp-b'));
    expect(api[0]).toEqual(INITIAL_FILTERS);
    expect(search()).toBe('');
    expect(store[conciliacaoFiltersStorageKey('emp-b')]).toBeUndefined();
  });
});
