/**
 * E-070 - Diário com até 1.000 partidas: acima de 50 só as linhas visíveis
 * entram no <tbody> (espaçadores mantêm a altura) e não há motion por linha.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DiarioTable } from './DiarioTable';
import type { PartidaFlat } from './types';

function partidas(n: number): PartidaFlat[] {
  return Array.from({ length: n }, (_, i) => ({
    data: '2026-11-01',
    numero: i + 1,
    historico: `Histórico ${i}`,
    conta_id: 'c1',
    conta_codigo: '1.1.01',
    conta_nome: 'Caixa',
    debito: i % 2 === 0 ? 100 : 0,
    credito: i % 2 === 0 ? 0 : 100,
  }));
}

// jsdom não faz layout: o contêiner de scroll passa a medir 600px.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
});
afterEach(() => vi.restoreAllMocks());

describe('DiarioTable (E-070)', () => {
  it('poucas partidas: renderiza todas, sem espaçadores', () => {
    const { container } = render(
      <DiarioTable diario={partidas(10)} totais={{ debito: 500, credito: 500 }} />
    );
    expect(screen.getByText('Histórico 9')).toBeInTheDocument();
    expect(container.querySelectorAll('tbody tr[aria-hidden]')).toHaveLength(0);
  });

  it('1.000 partidas: só a janela visível no DOM e espaçador com a altura do resto', async () => {
    const { container } = render(
      <DiarioTable diario={partidas(1500)} totais={{ debito: 75000, credito: 75000 }} />
    );
    expect(await screen.findByText('Histórico 0')).toBeInTheDocument();
    const linhas = container.querySelectorAll('tbody tr:not([aria-hidden])');
    expect(linhas.length).toBeGreaterThan(0);
    expect(linhas.length).toBeLessThan(50);
    expect(screen.queryByText('Histórico 999')).toBeNull();
    const espacador = container.querySelector<HTMLElement>('tbody tr[aria-hidden]:last-child')!;
    // limite de 1.000 partidas preservado: altura total = 1.000 x 72px
    expect(parseInt(espacador.style.height, 10)).toBeGreaterThan(60000);
    expect(parseInt(espacador.style.height, 10)).toBeLessThan(1000 * 72);
    // totais seguem no rodapé
    expect(screen.getByText('Totais')).toBeInTheDocument();
  });
});
