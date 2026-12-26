import { describe, it, expect } from 'vitest';
import {
  calcularAliquotaIrpfm,
  calcularIrpfMensal,
  otimizarProLabore,
  redistribuirProLabore,
  simularPessoaFisica,
} from '../pf-vinculada';

describe('Tributação PF vinculada — Lei 15.270/2025', () => {
  it('isenta IRPF até R$ 5.000/mês', () => {
    expect(calcularIrpfMensal(5_000)).toBe(0);
    expect(calcularIrpfMensal(0)).toBe(0);
  });

  // Base = bruto − maior entre desconto simplificado e INSS; redução medida pelo bruto.
  it.each([
    [5_000.01, 0],
    [6_000, 380.02], // base 5.340 → 559,77 − redução de 179,75
    [10_000, 1_584.88], // base 10.000 − INSS no teto (932,31), sem redução
  ])('IRPF mensal de R$ %f é R$ %f', (bruto, imposto) => {
    expect(calcularIrpfMensal(bruto)).toBeCloseTo(imposto, 2);
  });

  it('limita o INSS a 11% do teto previdenciário de 2026', () => {
    const r = simularPessoaFisica({ proLaboreMensal: 20_000 });
    expect(r.inss).toBeCloseTo(932.31 * 12, 2);
  });

  it('arredonda a restituição em centavos, sem resíduo de ponto flutuante', () => {
    // 0,1 × 3 = 0,30000000000000004 de retido contra mínimo zero.
    const r = simularPessoaFisica({ proLaboreMensal: 0, irrfRetidoPorMes: [0.1, 0.1, 0.1] });
    expect(r.irpfm.restituivel).toBe(0.3);
  });

  it('não aplica IRPFM para renda total de R$ 480k', () => {
    const r = simularPessoaFisica({ proLaboreMensal: 15_000, dividendosMensais: 25_000 });
    expect(r.rendaTotalAnual).toBe(480_000);
    expect(r.irpfm.aplicavel).toBe(false);
    expect(r.irpfm.complementarDaa).toBe(0);
  });

  it('retém IRRF de 10% quando dividendos mensais superam R$ 50k', () => {
    const r = simularPessoaFisica({ proLaboreMensal: 20_000, dividendosMensais: 60_000 });
    expect(r.irrfDividendos).toBeCloseTo(60_000 * 0.1 * 12, 2);
    expect(r.alertas.some((a) => a.tipo === 'IRRF_10')).toBe(true);
  });

  it('não retém IRRF exatamente no limite de R$ 50k', () => {
    const r = simularPessoaFisica({ proLaboreMensal: 10_000, dividendosMensais: 50_000 });
    expect(r.irrfDividendos).toBe(0);
  });

  it('usa alíquota linear de 0% a 10% entre R$ 600k e R$ 1,2mi', () => {
    expect(calcularAliquotaIrpfm(600_000)).toBe(0);
    expect(calcularAliquotaIrpfm(900_000)).toBeCloseTo(0.05, 6);
    expect(calcularAliquotaIrpfm(1_200_000)).toBeCloseTo(0.1, 6);
    expect(calcularAliquotaIrpfm(1_500_000)).toBe(0.1);
  });

  it('calcula IRPFM de 10% (R$ 150k) para renda total de R$ 1,5mi', () => {
    const r = simularPessoaFisica({
      proLaboreMensal: 0,
      dividendosMensais: 125_000,
    });
    expect(r.rendaTotalAnual).toBe(1_500_000);
    expect(r.irpfm.impostoMinimo).toBeCloseTo(150_000, 2);
    // IRRF de 10% já cobre integralmente o mínimo → sem complemento na DAA.
    expect(r.irpfm.irJaPago).toBeCloseTo(150_000, 2);
    expect(r.irpfm.complementarDaa).toBeCloseTo(0, 2);
    expect(r.irpfm.restituivel).toBeCloseTo(0, 2);
  });

  it('gera complemento na DAA quando o IR pago é menor que o mínimo', () => {
    const r = simularPessoaFisica({
      proLaboreMensal: 5_000,
      dividendosMensais: 45_000,
      outrasRendasAnuais: 800_000,
    });
    expect(r.irpfm.aplicavel).toBe(true);
    expect(r.irpfm.complementarDaa).toBeGreaterThan(0);
  });

  it('alerta pejotização com pró-labore baixo e empresa relevante', () => {
    const r = simularPessoaFisica({ proLaboreMensal: 2_000, dividendosMensais: 40_000 });
    expect(r.alertas.some((a) => a.tipo === 'PRO_LABORE_BAIXO')).toBe(true);
  });

  it('alerta ausência total de pró-labore', () => {
    const r = simularPessoaFisica({ proLaboreMensal: 0, dividendosMensais: 30_000 });
    expect(r.alertas.some((a) => a.tipo === 'SEM_PRO_LABORE')).toBe(true);
  });

  it('mantém percentual e renda líquida coerentes', () => {
    const r = simularPessoaFisica({ proLaboreMensal: 15_000, dividendosMensais: 25_000 });
    expect(r.rendaLiquidaAnual).toBeCloseTo(r.rendaTotalAnual - r.totalTributadoAnual, 2);
    expect(r.percentualDaRenda).toBeGreaterThan(0);
  });

  it('otimizador nunca piora a carga atual', () => {
    const params = { proLaboreMensal: 5_000, dividendosMensais: 70_000 };
    const o = otimizarProLabore(params);
    expect(o.melhorCarga).toBeLessThanOrEqual(o.cargaAtual + 0.01);
    expect(o.economia).toBeGreaterThanOrEqual(0);
  });

  it('soma o IRRF mês a mês e fecha o total com as parcelas', () => {
    const r = simularPessoaFisica({
      proLaboreMensal: 0,
      dividendosPorMes: [100_000, 100_000, 40_000],
      irrfRetidoPorMes: [10_000, 0, 0],
    });
    expect(r.dividendosAnuais).toBe(240_000);
    expect(r.irrfDividendos).toBe(20_000);
    // Renda abaixo de R$ 600 mil: todo o retido volta no ajuste.
    expect(r.irpfm.restituivel).toBe(20_000);
    expect(r.totalTributadoAnual).toBe(0);
  });

  it('a carga anual não depende do IRRF retido, só a restituição', () => {
    const base = { proLaboreMensal: 0, dividendosMensais: 70_000 };
    const pelaRegra = simularPessoaFisica(base);
    const informado = simularPessoaFisica({ ...base, irrfRetidoPorMes: [3_000] });
    expect(informado.totalTributadoAnual).toBe(pelaRegra.totalTributadoAnual);
    expect(informado.irrfDividendos).toBe(pelaRegra.irrfDividendos - 4_000);
    expect(informado.irpfm.restituivel).toBeCloseTo(pelaRegra.irpfm.restituivel - 4_000, 2);
    // 840k → mínimo de 4% = 33.600; retidos 84.000.
    expect(pelaRegra.totalTributadoAnual).toBeCloseTo(33_600, 2);
    expect(pelaRegra.irpfm.restituivel).toBeCloseTo(50_400, 2);
  });

  it('alerta IRRF quando um único mês passa de R$ 50k, mesmo com média menor', () => {
    const r = simularPessoaFisica({ proLaboreMensal: 0, dividendosPorMes: [600_000] });
    expect(r.alertas.some((a) => a.tipo === 'IRRF_10')).toBe(true);
  });

  it('redistribui pró-labore mantendo o bruto anual e o perfil dos meses', () => {
    const c = redistribuirProLabore(
      { proLaboreMensal: 0, dividendosPorMes: [0, 120_000, 240_000] },
      10_000
    );
    expect(c.dividendosPorMes).toEqual([0, 80_000, 160_000]);
  });

  it('não inventa economia quando todo o dividendo sai em um mês', () => {
    const dividendosPorMes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 600_000];
    const o = otimizarProLabore({ proLaboreMensal: 0, dividendosPorMes });
    expect(o.cargaAtual).toBe(0);
    expect(o.economia).toBe(0);
  });

  it('otimizador não conta IRRF restituível como economia', () => {
    const o = otimizarProLabore({ proLaboreMensal: 0, dividendosMensais: 55_000 });
    // 660k → mínimo de 1% = 6.600; o resto do IRRF (66.000) volta no ajuste.
    expect(o.cargaAtual).toBeCloseTo(6_600, 2);
    expect(o.melhorProLaboreMensal).toBe(0);
    expect(o.economia).toBe(0);
  });

  it.each([
    [10_000, 30_000],
    [5_000, 100_000],
  ])('não recomenda zerar o pró-labore de %i com dividendos de %i/mês', (pl, dividendos) => {
    const o = otimizarProLabore({ proLaboreMensal: pl, dividendosMensais: dividendos });
    expect(o.melhorProLaboreMensal).toBe(1_621);
    expect(o.economia).toBeGreaterThan(0);
  });

  it.each([
    [500, 50_400],
    [1_000, 30_000],
  ])('abaixo do salário mínimo só mantém o atual (%i com dividendos %i)', (pl, dividendos) => {
    const o = otimizarProLabore({ proLaboreMensal: pl, dividendosMensais: dividendos });
    expect(o.melhorProLaboreMensal).toBe(pl);
    expect(o.economia).toBe(0);
  });

  it('o menor valor recomendado é o salário mínimo de R$ 1.621', () => {
    const o = otimizarProLabore({ proLaboreMensal: 2_000, dividendosMensais: 50_400 });
    expect(o.melhorProLaboreMensal).toBe(1_621);
  });

  it('trata entradas inválidas sem quebrar', () => {
    const r = simularPessoaFisica({ proLaboreMensal: Number.NaN, dividendosMensais: -100 });
    expect(r.rendaTotalAnual).toBe(0);
    expect(r.totalTributadoAnual).toBe(0);
    expect(r.percentualDaRenda).toBe(0);
  });
});
