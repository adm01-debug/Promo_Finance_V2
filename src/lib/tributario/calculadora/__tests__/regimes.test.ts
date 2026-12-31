import { describe, it, expect } from 'vitest';
import { calcularLucroPresumido } from '../lucro-presumido';
import { calcularSimplesNacional } from '../simples-nacional';
import { calcularReformaTributaria } from '../reforma-tributaria';
import { REF_CBS_2027, REF_IBS } from '@/config/reforma-tributaria';

describe('calcularLucroPresumido', () => {
  const base = {
    receitas: { receitaBrutaAnual: 3_000_000, percentualServicos: 0 },
    atividade: 'comercio' as const,
    folha: { folhaAnual: 400_000 },
    estadualMunicipal: { aliquotaIcms: 0.18 },
  };

  it('comércio presume 8% IRPJ / 12% CSLL', () => {
    const r = calcularLucroPresumido(base);
    // IRPJ base = 3mi * 8% = 240k → 15% = 36k
    // Adicional trim: (240k/4 - 60k) = 0 → sem adicional
    expect(r.tributos.find((t) => t.nome === 'IRPJ')!.valor).toBeCloseTo(36_000, 0);
    // CSLL: 3mi*12%*9% = 32.4k
    expect(r.tributos.find((t) => t.nome === 'CSLL')!.valor).toBeCloseTo(32_400, 0);
  });

  it('rejeita receita > R$ 78 mi', () => {
    const r = calcularLucroPresumido({
      ...base,
      receitas: { receitaBrutaAnual: 80_000_000, percentualServicos: 0 },
    });
    expect(r.elegivel).toBe(false);
  });

  it('PIS/COFINS cumulativo (0,65% + 3%)', () => {
    const r = calcularLucroPresumido(base);
    expect(r.tributos.find((t) => t.nome === 'PIS')!.valor).toBeCloseTo(19_500, 0);
    expect(r.tributos.find((t) => t.nome === 'COFINS')!.valor).toBeCloseTo(90_000, 0);
  });

  it('serviços presume 32%', () => {
    const r = calcularLucroPresumido({
      ...base,
      atividade: 'servicos_geral',
      receitas: { receitaBrutaAnual: 1_000_000, percentualServicos: 100 },
      estadualMunicipal: { aliquotaIss: 0.05 },
    });
    // 1mi * 32% = 320k → 15% = 48k + adic (320k/4 - 60k)*4*10% = 8k
    expect(r.tributos.find((t) => t.nome === 'IRPJ')!.valor).toBeCloseTo(56_000, 0);
  });
});

describe('calcularSimplesNacional', () => {
  const base = {
    receitas: { receitaBrutaAnual: 500_000, percentualServicos: 0 },
    anexo: 'I' as const,
    rbt12: 500_000,
    folha12m: 100_000,
  };

  it('calcula DAS pelo Anexo I faixa 3', () => {
    const r = calcularSimplesNacional(base);
    // aliq efetiva = (500k*9.5% - 13860)/500k = 6.728%
    expect(r.cargaEfetiva).toBeCloseTo(6.728, 2);
  });

  it('rejeita RBT12 > 4,8 mi', () => {
    const r = calcularSimplesNacional({ ...base, rbt12: 5_000_000 });
    expect(r.elegivel).toBe(false);
  });

  it('Fator R ≥ 28% muda Anexo V para III', () => {
    const r = calcularSimplesNacional({ ...base, anexo: 'V', folha12m: 200_000 });
    // 200k/500k = 40% ≥ 28% → III
    expect(r.alertas.some((a) => a.includes('Anexo III'))).toBe(true);
  });

  it('sublimite alerta', () => {
    const r = calcularSimplesNacional({
      ...base,
      receitas: { receitaBrutaAnual: 4_000_000, percentualServicos: 0 },
      rbt12: 4_000_000,
    });
    expect(r.alertas.some((a) => a.includes('sublimite'))).toBe(true);
  });
});

describe('calcularSimplesNacional — parcelas fora do DAS', () => {
  const total = (r: ReturnType<typeof calcularSimplesNacional>, nome: string) =>
    r.tributos.find((t) => t.nome === nome)?.valor ?? 0;

  it('Anexo IV soma a CPP patronal (20% + RAT) ao total', () => {
    const r = calcularSimplesNacional({
      receitas: { receitaBrutaAnual: 3_000_000, percentualServicos: 100 },
      anexo: 'IV',
      rbt12: 3_000_000,
      folha12m: 1_500_000,
      folha: { folhaAnual: 1_500_000, aliquotaRat: 0.02 },
    });
    expect(total(r, 'CPP')).toBeCloseTo(330_000, 2);
    expect(r.totalAPagar).toBeCloseTo(total(r, 'DAS') + 330_000, 2);
    expect(total(r, 'ICMS')).toBe(0);
  });

  it('acima do sublimite soma ICMS e ISS com as alíquotas e créditos informados', () => {
    const r = calcularSimplesNacional({
      receitas: { receitaBrutaAnual: 4_200_000, percentualServicos: 50 },
      anexo: 'I',
      rbt12: 4_200_000,
      folha12m: 0,
      estadualMunicipal: { aliquotaIcms: 0.12, aliquotaIss: 0.03, creditoIcmsCompras: 52_000 },
    });
    expect(total(r, 'ICMS')).toBeCloseTo(2_100_000 * 0.12 - 52_000, 2);
    expect(total(r, 'ISS')).toBeCloseTo(63_000, 2);
    expect(r.totalAPagar).toBeCloseTo(total(r, 'DAS') + 200_000 + 63_000, 2);
  });

  it('Anexo IV acima do sublimite mantém o DAS da 6ª faixa e soma ISS e CPP por fora', () => {
    const r = calcularSimplesNacional({
      receitas: { receitaBrutaAnual: 4_000_000, percentualServicos: 100 },
      anexo: 'IV',
      rbt12: 4_000_000,
      folha12m: 800_000,
    });
    // 6ª faixa: 4mi × 33% − 828k = 492k, repartidos só entre IRPJ, CSLL, Cofins e PIS
    expect(total(r, 'DAS')).toBeCloseTo(492_000, 2);
    expect(total(r, 'ISS')).toBeCloseTo(200_000, 2);
    expect(total(r, 'CPP')).toBeCloseTo(176_000, 2);
    expect(r.totalAPagar).toBeCloseTo(868_000, 2);
  });
});

describe('calcularReformaTributaria', () => {
  const base = {
    receitas: { receitaBrutaAnual: 1_000_000, percentualServicos: 50 },
    anoReferencia: 2033,
  };

  it('2033: apenas CBS+IBS, sem resíduos', () => {
    const r = calcularReformaTributaria(base);
    expect(r.tributos.find((t) => t.nome === 'ICMS residual')!.valor).toBe(0);
    expect(r.tributos.find((t) => t.nome === 'ISS residual')!.valor).toBe(0);
    // CBS = REF_CBS_2027 (sem o -0.1 de transição, 2033 é pleno) + IBS = REF_IBS
    expect(r.cargaEfetiva).toBeCloseTo(REF_CBS_2027 + REF_IBS, 1);
  });

  it('ICMS e ISS residuais usam as alíquotas informadas', () => {
    const r = calcularReformaTributaria({
      ...base,
      anoReferencia: 2026,
      aliquotaIcms: 0.12,
      aliquotaIss: 0.02,
    });
    expect(r.tributos.find((t) => t.nome === 'ICMS residual')!.valor).toBeCloseTo(60_000, 2);
    expect(r.tributos.find((t) => t.nome === 'ISS residual')!.valor).toBeCloseTo(10_000, 2);
  });

  it('2026: alíquotas teste 0,9% + 0,1%', () => {
    const r = calcularReformaTributaria({ ...base, anoReferencia: 2026 });
    // CBS 0.9% + IBS 0.1% + PIS+COFINS+ICMS+ISS integrais
    expect(r.tributos.find((t) => t.nome === 'CBS')!.aliquotaEfetiva).toBeCloseTo(0.009, 4);
  });

  it('regime reduzido aplica desconto', () => {
    const r = calcularReformaTributaria({ ...base, regimeEspecialReducao: 0.6 });
    expect(r.tributos.find((t) => t.nome === 'CBS')!.aliquotaEfetiva).toBeCloseTo(
      (REF_CBS_2027 / 100) * 0.4,
      4
    );
  });

  it('imposto seletivo aplica sobre categorias com alíquota informada pelo usuário', () => {
    const r = calcularReformaTributaria({
      ...base,
      categoriaImpostoSeletivo: 'produtos_fumigenos',
      aliquotaISCustomizada: 25,
    });
    // base = vendas (1mi × 50% serviços) = 500k → 25% = 125k
    expect(r.tributos.find((t) => t.nome === 'Imposto Seletivo')!.valor).toBeCloseTo(125_000, 0);
  });

  it('categoria de IS sem alíquota informada não aplica imposto — lei não fixa alíquota por categoria', () => {
    const r = calcularReformaTributaria({
      ...base,
      categoriaImpostoSeletivo: 'produtos_fumigenos',
    });
    expect(r.tributos.find((t) => t.nome === 'Imposto Seletivo')!.valor).toBe(0);
  });

  it('categorias novas da LC 214/2025 aplicam alíquota na base de bens', () => {
    const r = calcularReformaTributaria({
      ...base,
      categoriaImpostoSeletivo: 'embarcacoes_aeronaves',
      aliquotaISCustomizada: 10,
    });
    // base = vendas 500k → 10% = 50k
    const tributo = r.tributos.find((t) => t.nome === 'Imposto Seletivo')!;
    expect(tributo.valor).toBeCloseTo(50_000, 0);
    expect(tributo.base).toBeCloseTo(500_000, 0);
  });
});
