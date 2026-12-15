/**
 * N-065 — a barra inferior mantém o item-pai marcado em rota filha (antes era
 * só match exato: em `/contas-pagar/bloqueios` nenhum item ficava ativo e a
 * barra perdia o `aria-current`).
 * N-066 — o botão Menu tem nome acessível próprio e o contador diz do que é.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const contador = { valor: 0 };
vi.mock('@/hooks/useAprovacoesPendentesCount', () => ({
  useAprovacoesPendentesCount: () => ({ count: contador.valor }),
}));

import { MobileBottomNav } from '../MobileBottomNav';

function montar(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <MobileBottomNav onMenuClick={vi.fn()} />
    </MemoryRouter>
  );
}

/** Links da barra com aria-current, na ordem do DOM. */
function marcados() {
  return screen
    .getAllByRole('link')
    .filter((a) => a.getAttribute('aria-current'))
    .map((a) => [a.getAttribute('href'), a.getAttribute('aria-current')]);
}

describe('MobileBottomNav — item ativo (N-065)', () => {
  it('rota exata marca o item como página atual', () => {
    montar('/contas-pagar');
    expect(marcados()).toEqual([['/contas-pagar', 'page']]);
  });

  it('rota filha mantém o item-pai marcado, como "location"', () => {
    montar('/contas-pagar/bloqueios');
    expect(marcados()).toEqual([['/contas-pagar', 'location']]);
  });

  it('nunca marca dois itens, nem duas "page" (invariante do N-064)', () => {
    const rotas = ['/', '/dashboard', '/contas-pagar/bloqueios', '/contas-receber', '/expert'];
    for (const rota of rotas) {
      const { unmount } = montar(rota);
      const atuais = marcados();
      expect(atuais.length, rota).toBeLessThanOrEqual(1);
      expect(atuais.filter(([, v]) => v === 'page').length, rota).toBeLessThanOrEqual(1);
      unmount();
    }
  });

  it('/dashboard mantém o item do painel marcado', () => {
    montar('/dashboard');
    expect(marcados()).toEqual([['/', 'page']]);
  });

  it('rota fora da barra não marca ninguém', () => {
    montar('/configuracoes');
    expect(marcados()).toEqual([]);
  });
});

describe('MobileBottomNav — botão Menu (N-066)', () => {
  it('sem pendências, o nome é só "Abrir menu"', () => {
    contador.valor = 0;
    montar('/');
    expect(screen.getByRole('button', { name: 'Abrir menu' })).toHaveAttribute(
      'aria-haspopup',
      'menu'
    );
  });

  it('com pendências, o nome diz quantas e de que são', () => {
    contador.valor = 3;
    montar('/');
    expect(
      screen.getByRole('button', { name: 'Abrir menu, 3 aprovações pendentes' })
    ).toBeInTheDocument();
  });

  it('uma pendência fala no singular', () => {
    contador.valor = 1;
    montar('/');
    expect(
      screen.getByRole('button', { name: 'Abrir menu, 1 aprovação pendente' })
    ).toBeInTheDocument();
  });
});
