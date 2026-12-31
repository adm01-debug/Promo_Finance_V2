import { describe, it, expect } from 'vitest';
import { REF_CBS_2027 } from '@/config/reforma-tributaria';
import {
  PREMISSAS_PADRAO,
  calcularCenario,
  type FontesContabeis,
  type PremissasCenario,
} from '../simulacao-regimes';
import {
  agruparTributos,
  formatarPercentual,
  montarLinhasTributos,
  regimeParaEnum,
  type LinhaTributoInsert,
  type LinhaTributoLida,
} from '../tributos-detalhados';

const fontes = (faturamento: number, compras = 0, folha = 0): FontesContabeis => ({
  faturamento12m: faturamento,
  comprasServicos12m: compras,
  folha12m: folha,
  remuneracao12m: folha,
  notasConsideradas: 10,
  titulosConsiderados: 0,
  fonteFaturamento: 'notas_fiscais',
  fonteFolha: 'sem_dados',
  janelaInicio: '2025-12-01',
  truncado: false,
});

function linhasDe(f: FontesContabeis, p: Partial<PremissasCenario>) {
  const premissas = { ...PREMISSAS_PADRAO, nome: 'x', ...p };
  const cenario = calcularCenario(f, premissas);
  const linhas = montarLinhasTributos({
    empresaId: 'emp-1',
    simulacaoId: 'sim-1',
    fontes: f,
    premissas,
    cenario,
  });
  return { cenario, linhas };
}

const memoria = (l: LinhaTributoInsert) => l.memoria_calculo as Record<string, unknown>;
const soma = (ls: LinhaTributoInsert[], sistema: string) =>
  ls
    .filter((l) => memoria(l).sistema === sistema && memoria(l).compoe_carga !== false)
    .reduce((s, l) => s + l.valor_apurado, 0);

describe('regimeParaEnum', () => {
  it('mapeia os rotulos do dialogo para o enum do banco', () => {
    expect(regimeParaEnum('Simples Nacional')).toBe('SIMPLES');
    expect(regimeParaEnum('Lucro Presumido')).toBe('PRESUMIDO');
    expect(regimeParaEnum('Lucro Real')).toBe('REAL');
  });

  it('recusa regime desconhecido em vez de gravar valor invalido', () => {
    expect(() => regimeParaEnum('Outro')).toThrow(/regime_tributario_enum/);
  });
});

describe('montarLinhasTributos', () => {
  it('Simples elegivel: DAS fecha com a carga atual e CBS/IBS entram no lado da reforma', () => {
    const { cenario, linhas } = linhasDe(fontes(1_000_000, 300_000, 200_000), {
      anoReferencia: 2033,
      regimeAtual: 'Simples Nacional',
      anexoSimples: 'I',
    });
    expect(linhas.map((l) => l.tributo)).toEqual(expect.arrayContaining(['DAS', 'CBS', 'IBS']));
    expect(linhas.find((l) => l.tributo === 'ICMS')).toBeUndefined();
    expect(soma(linhas, 'atual')).toBeCloseTo(cenario.cargaAtual, 1);
    expect(soma(linhas, 'reforma')).toBeCloseTo(cenario.cargaSimulada, 1);
    for (const l of linhas) {
      expect(l.regime).toBe('SIMPLES');
      expect(l.empresa_id).toBe('emp-1');
      expect(l.simulacao_id).toBe('sim-1');
      expect(l.adicional).toBe(0);
      expect(l.fcp).toBe(0);
      expect(l.retencoes).toBe(0);
      expect(l.base_legal.length).toBeGreaterThan(0);
    }
  });

  it('Lucro Presumido: ICMS/ISS/PIS/COFINS do motor fecham com a carga atual', () => {
    const { cenario, linhas } = linhasDe(fontes(2_000_000, 500_000), {
      anoReferencia: 2029,
      regimeAtual: 'Lucro Presumido',
      percentualVendas: 60,
    });
    const tributos = linhas.filter((l) => memoria(l).sistema === 'atual').map((l) => l.tributo);
    expect(tributos).toEqual(['ICMS', 'ISS', 'PIS', 'COFINS']);
    expect(soma(linhas, 'atual')).toBeCloseTo(cenario.cargaAtual, 1);
    expect(soma(linhas, 'reforma')).toBeCloseTo(cenario.cargaSimulada, 1);
    const icms = linhas.find((l) => l.tributo === 'ICMS');
    expect(icms?.regime).toBe('PRESUMIDO');
    expect(icms?.base_calculo).toBe(1_200_000);
    expect(icms?.aliquota).toBe(0.18);
    expect(icms?.valor_apurado).toBe(216_000);
    // créditos de PIS/COFINS vêm das compras: 500 mil × 1,65%
    expect(linhas.find((l) => l.tributo === 'PIS')?.creditos).toBe(8250);
  });

  it('transicao: residuais de ICMS/ISS/PIS/COFINS entram como linhas do lado da reforma', () => {
    const { cenario, linhas } = linhasDe(fontes(2_000_000, 500_000), {
      anoReferencia: 2029,
      regimeAtual: 'Lucro Real',
    });
    expect(cenario.residuais.total).toBeGreaterThan(0);
    const residuais = linhas.filter((l) => l.tributo.includes('residual'));
    expect(residuais.length).toBeGreaterThan(0);
    expect(residuais.every((l) => memoria(l).sistema === 'reforma')).toBe(true);
    expect(linhas[0].regime).toBe('REAL');
  });

  it('ano-teste: CBS/IBS ficam como referencia e nao somam na carga simulada', () => {
    const { cenario, linhas } = linhasDe(fontes(1_000_000, 100_000), {
      anoReferencia: 2026,
      regimeAtual: 'Lucro Presumido',
    });
    expect(cenario.anoTeste).toBe(true);
    const cbs = linhas.find((l) => l.tributo === 'CBS');
    expect(memoria(cbs as LinhaTributoInsert).compoe_carga).toBe(false);
    expect(memoria(cbs as LinhaTributoInsert).ano_teste).toBe(true);
    expect(soma(linhas, 'reforma')).toBeCloseTo(cenario.cargaSimulada, 1);
  });

  it('Simples acima do sublimite: ICMS/ISS fora do DAS e total fecham com a carga atual', () => {
    const { cenario, linhas } = linhasDe(fontes(4_000_000, 500_000, 600_000), {
      anoReferencia: 2033,
      regimeAtual: 'Simples Nacional',
      percentualVendas: 50,
    });
    const tributos = linhas.map((l) => l.tributo);
    expect(tributos).toContain('ICMS (fora do DAS)');
    expect(tributos).toContain('ISS (fora do DAS)');
    expect(soma(linhas, 'atual')).toBeCloseTo(cenario.cargaAtual, 1);
  });

  it('respeita o CHECK do banco: aliquota entre 0 e 1 e numericos finitos', () => {
    const cenarios: Array<[FontesContabeis, Partial<PremissasCenario>]> = [
      [fontes(1_000_000, 300_000, 200_000), { regimeAtual: 'Simples Nacional' }],
      [fontes(1_000_000, 5_000_000), { regimeAtual: 'Lucro Real', anoReferencia: 2033 }],
      [
        fontes(1_000_000),
        { regimeAtual: 'Lucro Presumido', cenarioCbs: 'tcu', anoReferencia: 2033 },
      ],
      [
        fontes(1_000_000),
        { regimeAtual: 'Lucro Presumido', cenarioCbs: 'livre', aliquotaCbsOverride: 250 },
      ],
    ];
    for (const [f, p] of cenarios) {
      for (const l of linhasDe(f, p).linhas) {
        expect(l.aliquota).toBeGreaterThanOrEqual(0);
        expect(l.aliquota).toBeLessThanOrEqual(1);
        for (const v of [l.base_calculo, l.valor_apurado, l.creditos]) {
          expect(Number.isFinite(v)).toBe(true);
        }
      }
    }
  });

  it('deriva a aliquota implicita de CBS/IBS do motor (cenario de referencia = REF_CBS_2027)', () => {
    const { linhas } = linhasDe(fontes(1_000_000, 200_000), {
      anoReferencia: 2033,
      regimeAtual: 'Lucro Presumido',
      cenarioCbs: 'tcu',
    });
    // Fonte única da alíquota de referência (src/config/reforma-tributaria.ts),
    // sobrescrevível por env — o teste segue a fonte, não um literal.
    expect(linhas.find((l) => l.tributo === 'CBS')?.aliquota).toBeCloseTo(REF_CBS_2027 / 100, 6);
  });
});

describe('agruparTributos', () => {
  const linha = (
    id: string,
    tributo: string,
    valor: number,
    mem: Record<string, unknown> | null
  ): LinhaTributoLida => ({
    id,
    tributo,
    regime: 'SIMPLES',
    base_calculo: 0,
    aliquota: 0,
    valor_apurado: valor,
    creditos: 0,
    base_legal: 'x',
    memoria_calculo: mem as LinhaTributoLida['memoria_calculo'],
  });

  it('separa por lado, ordena pela ordem gravada e ignora referencia no total', () => {
    const grupos = agruparTributos([
      linha('3', 'CBS', 50, { sistema: 'reforma', ordem: 2, compoe_carga: false }),
      linha('2', 'COFINS', 70, { sistema: 'atual', ordem: 2 }),
      linha('1', 'ICMS', 30, { sistema: 'atual', ordem: 1 }),
      linha('4', 'IBS', 10, { sistema: 'reforma', ordem: 3 }),
    ]);
    expect(grupos.map((g) => g.sistema)).toEqual(['atual', 'reforma']);
    expect(grupos[0].linhas.map((l) => l.tributo)).toEqual(['ICMS', 'COFINS']);
    expect(grupos[0].total).toBe(100);
    expect(grupos[1].total).toBe(10);
  });

  it('linhas sem memoria de calculo caem em "Outros"', () => {
    const grupos = agruparTributos([linha('1', 'ISS', 5, null)]);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].sistema).toBe('outros');
    expect(agruparTributos([])).toEqual([]);
  });
});

describe('formatarPercentual', () => {
  it('formata fracao em pt-BR', () => {
    expect(formatarPercentual(0.0165)).toBe('1,65%');
    expect(formatarPercentual(0.009)).toBe('0,90%');
    expect(formatarPercentual(null)).toBe('0,00%');
  });
});
