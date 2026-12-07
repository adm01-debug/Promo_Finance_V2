/**
 * `vw_dre_mensal` (19 meses em produção) só tinha hook órfão. Cobre a aba:
 * ordenação ano+mês, totais, estado vazio e erro.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DreMensalTab } from '../DreMensalTab';

const mocks = vi.hoisted(() => ({
  estado: { data: [] as unknown[], isLoading: false, error: null as unknown },
}));

vi.mock('@/hooks/useViews', () => ({ useDREMensal: () => mocks.estado }));

const linha = (ano: number, mes: number, receita: number, tributos: number) => ({
  ano,
  mes,
  receita_bruta: receita,
  receita_servicos: receita,
  receita_vendas: 0,
  impostos_federais: tributos,
  impostos_municipais: 0,
  total_tributos: tributos,
  carga_tributaria_pct: (tributos / receita) * 100,
});

beforeEach(() => {
  mocks.estado = { data: [], isLoading: false, error: null };
});

describe('DreMensalTab', () => {
  it('ordena por ano e mês e soma os totais', () => {
    mocks.estado = {
      data: [linha(2026, 1, 100000, 16000), linha(2025, 12, 100000, 17000)],
      isLoading: false,
      error: null,
    };
    render(<DreMensalTab empresaId="e1" />);
    const celulas = screen.getAllByText(/\/20(25|26)$/).map((c) => c.textContent);
    expect(celulas).toEqual(['Dez/2025', 'Jan/2026']);
    expect(screen.getByText(/2 meses/)).toBeTruthy();
    expect(screen.getByText(/carga 16,50%/)).toBeTruthy();
  });

  it('mostra estado vazio', () => {
    render(<DreMensalTab empresaId="e1" />);
    expect(screen.getByText(/Nenhum faturamento mensal cadastrado/)).toBeTruthy();
  });

  it('mostra o erro', () => {
    mocks.estado = { data: [], isLoading: false, error: { message: 'permission denied' } };
    render(<DreMensalTab empresaId="e1" />);
    expect(screen.getByText(/permission denied/)).toBeTruthy();
  });
});
