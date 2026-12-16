import { describe, it, expect } from 'vitest';
import {
  resumirRealizadoPorPeriodo,
  calcularAtingimento,
  realizadoDaMeta,
} from '../metas-realizado';

const movs = [
  { data: '2026-12-01', tipo: 'receita', valor: 1000 },
  { data: '2026-12-15', tipo: 'entrada', valor: 500.5 },
  { data: '2026-12-03', tipo: 'despesa', valor: 300 },
  { data: '2026-12-20', tipo: 'saida', valor: 200 },
  { data: '2026-11-30', tipo: 'receita', valor: 9999 },
  { data: '2027-01-01', tipo: 'receita', valor: 9999 },
  { data: '2026-12-31', tipo: 'transferencia', valor: 4000 },
  { data: 'lixo', tipo: 'receita', valor: 777 },
];

describe('resumirRealizadoPorPeriodo', () => {
  it('soma apenas o período e normaliza entrada/receita e saida/despesa', () => {
    const r = resumirRealizadoPorPeriodo(movs, 2026, 12);
    expect(r.receita).toBe(1500.5);
    expect(r.despesa).toBe(500);
    expect(r.lucro).toBe(1000.5);
    expect(r.totalMovimentos).toBe(4);
  });

  it('período sem movimento devolve zeros (estado vazio explícito)', () => {
    const r = resumirRealizadoPorPeriodo(movs, 2025, 3);
    expect(r).toEqual({ receita: 0, despesa: 0, lucro: 0, totalMovimentos: 0 });
  });

  it('ignora valores não numéricos sem quebrar a soma', () => {
    const r = resumirRealizadoPorPeriodo(
      [{ data: '2026-12-05', tipo: 'receita', valor: Number.NaN }],
      2026,
      12,
    );
    expect(r.receita).toBe(0);
    expect(r.totalMovimentos).toBe(0);
  });

  it('lucro pode ser negativo quando a despesa supera a receita', () => {
    const r = resumirRealizadoPorPeriodo(
      [
        { data: '2026-12-01', tipo: 'receita', valor: 100 },
        { data: '2026-12-02', tipo: 'despesa', valor: 250 },
      ],
      2026,
      12,
    );
    expect(r.lucro).toBe(-150);
  });
});

describe('calcularAtingimento', () => {
  it('devolve percentual com uma casa', () => {
    expect(calcularAtingimento(350, 1000)).toBe(35);
    expect(calcularAtingimento(1234.56, 1000)).toBe(123.5);
  });

  it('meta zero ou inválida não gera divisão por zero', () => {
    expect(calcularAtingimento(350, 0)).toBe(0);
    expect(calcularAtingimento(350, Number.NaN)).toBe(0);
  });

  it('realizado negativo satura em zero', () => {
    expect(calcularAtingimento(-50, 1000)).toBe(0);
  });
});

describe('realizadoDaMeta', () => {
  it('escolhe a métrica conforme o tipo da meta', () => {
    const resumo = { receita: 1000, despesa: 400, lucro: 600, totalMovimentos: 3 };
    expect(realizadoDaMeta('receita', resumo)).toBe(1000);
    expect(realizadoDaMeta('despesa', resumo)).toBe(400);
    expect(realizadoDaMeta('lucro', resumo)).toBe(600);
    expect(realizadoDaMeta('outro', resumo)).toBeNull();
  });
});