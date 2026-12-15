import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import type { NavigateFunction } from 'react-router-dom';
import { useUrlPage } from '../useUrlPage';

let nav: NavigateFunction;
let setPage: ReturnType<typeof useUrlPage>[1];

function Probe() {
  const [page, set] = useUrlPage();
  setPage = set;
  nav = useNavigate();
  const { pathname, search } = useLocation();
  return (
    <>
      <span data-testid="page">{page}</span>
      <span data-testid="url">{pathname + search}</span>
    </>
  );
}

function setup(initial = '/contas-pagar') {
  render(
    <MemoryRouter initialEntries={[initial]}>
      <Probe />
    </MemoryRouter>
  );
}

const page = () => screen.getByTestId('page').textContent;
const url = () => screen.getByTestId('url').textContent;

describe('useUrlPage (N-021)', () => {
  it('lê ?page= da URL e ignora valores inválidos', () => {
    setup('/contas-pagar?page=7&highlight=abc');
    expect(page()).toBe('7');
  });

  it.each(['0', '-2', 'abc', '1.5', ''])('?page=%s cai na página 1', (v) => {
    setup(`/contas-pagar?page=${v}`);
    expect(page()).toBe('1');
  });

  it('trocar de página grava na URL preservando outros params; página 1 sai da URL', () => {
    setup('/contas-pagar?status=pendente');
    act(() => setPage(7));
    expect(url()).toBe('/contas-pagar?status=pendente&page=7');
    act(() => setPage((p) => p + 1));
    expect(page()).toBe('8');
    act(() => setPage(1));
    expect(url()).toBe('/contas-pagar?status=pendente');
  });

  it('Voltar do detalhe devolve a página em que o usuário estava', () => {
    setup('/contas-pagar');
    act(() => setPage(7));
    act(() => nav('/contas-pagar/detalhe'));
    act(() => nav(-1));
    expect(url()).toBe('/contas-pagar?page=7');
    expect(page()).toBe('7');
  });

  it('setter guardado de um render antigo ainda enxerga a página atual', () => {
    setup('/contas-pagar');
    const stale = setPage;
    act(() => setPage(5));
    act(() => stale(1));
    expect(page()).toBe('1');
    expect(url()).toBe('/contas-pagar');
  });
});
