// Valor anual usado pela edge `decidir-regime` (PDF executivo e relatório anual).
import { describe, it, expect } from 'vitest';
import {
  faturamentoAnualDoHistorico,
  folhaAnualDoHistorico,
} from '../../../../supabase/functions/decidir-regime/anual';

/** `n` meses consecutivos terminando em `ano`/`mes`, do mais recente ao mais antigo. */
const meses = (ano: number, mes: number, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(ano, mes - 1 - i, 1);
    return { ano: d.getFullYear(), mes: d.getMonth() + 1 };
  });

const faturamento = (ano: number, mes: number, n: number) =>
  meses(ano, mes, n).map((m) => ({ ...m, receita_bruta: 100 }));

describe('valor anual do histórico em decidir-regime', () => {
  it('ano incompleto usa 12 meses, não só os meses do ano de referência', () => {
    // ago/25 a jul/26: o ano de 2026 tem 7 meses.
    expect(faturamentoAnualDoHistorico(faturamento(2026, 7, 12), 2026, 12)).toBe(1200);
  });

  it('em janeiro um mês não vira o ano', () => {
    expect(faturamentoAnualDoHistorico(faturamento(2027, 1, 13), 2027, 1)).toBe(1200);
  });

  it('ano de referência completo continua sendo o próprio ano (relatório anual)', () => {
    const hist = faturamento(2025, 12, 24).map((m) =>
      m.ano === 2025 && m.mes === 12 ? { ...m, receita_bruta: 500 } : m
    );
    expect(faturamentoAnualDoHistorico(hist, 2025, 12)).toBe(1600);
  });

  it('menos de 12 meses é proporcionalizado, como no RBT12 do motor', () => {
    expect(faturamentoAnualDoHistorico(faturamento(2026, 7, 7), 2026, 12)).toBeCloseTo(1200);
  });

  it('sem mês anterior à referência, mantém a soma do que existe', () => {
    expect(faturamentoAnualDoHistorico(faturamento(2026, 12, 1), 2026, 12)).toBe(100);
    expect(faturamentoAnualDoHistorico([], 2026, 12)).toBe(0);
  });

  it('a folha segue a mesma janela', () => {
    const folha = meses(2026, 7, 12).map((m) => ({
      ...m,
      salarios: 10,
      pro_labore: 0,
      encargos: 0,
      total_folha: 10,
    }));
    expect(folhaAnualDoHistorico(folha, 2026, 12)).toBe(120);
  });
});
