import { describe, it, expect } from 'vitest';
import { executarMonteCarlo } from '../SimulacaoMonteCarlo';

const projecoes = Array.from({ length: 30 }, (_, i) => ({
  data: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
  receitas: 5000,
  despesas: 3000,
  saldo: 2000,
}));

describe('executarMonteCarlo — reprodutibilidade (etapa 046)', () => {
  it('a mesma semente reproduz exatamente o mesmo resultado', () => {
    const a = executarMonteCarlo(projecoes, 10000, 200, 42);
    const b = executarMonteCarlo(projecoes, 10000, 200, 42);

    expect(a.percentil10).toEqual(b.percentil10);
    expect(a.percentil50).toEqual(b.percentil50);
    expect(a.percentil90).toEqual(b.percentil90);
    expect(a.probabilidadeRuptura).toBe(b.probabilidadeRuptura);
    expect(a.saldoMedioFinal).toBe(b.saldoMedioFinal);
    expect(a.desviopadrao).toBe(b.desviopadrao);
  });

  it('sementes diferentes produzem cenários diferentes', () => {
    const a = executarMonteCarlo(projecoes, 10000, 200, 1);
    const b = executarMonteCarlo(projecoes, 10000, 200, 2);

    expect(a.saldoMedioFinal).not.toBe(b.saldoMedioFinal);
  });

  it('mantém os percentis ordenados e o cenário sem projeções vazio', () => {
    const r = executarMonteCarlo(projecoes, 10000, 200, 7);
    for (let d = 0; d < projecoes.length; d++) {
      expect(r.percentil10[d]).toBeLessThanOrEqual(r.percentil50[d]);
      expect(r.percentil50[d]).toBeLessThanOrEqual(r.percentil90[d]);
    }

    const vazio = executarMonteCarlo([], 1234, 200, 7);
    expect(vazio.percentil10).toEqual([]);
    expect(vazio.probabilidadeRuptura).toBe(0);
    expect(vazio.saldoMedioFinal).toBe(1234);
  });
});
