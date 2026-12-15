import { describe, it, expect } from 'vitest';
import { projetarReforma, type ParametrosProjecao } from '../projecao-reforma';
import {
  agruparProjecoes,
  montarLinhasProjecao,
  parametrosProjecaoSchema,
  rotuloProjecaoSchema,
  type ProjecaoReformaRow,
} from '../projecao-reforma-salva';

const params: ParametrosProjecao = {
  faturamentoAnual: 1_200_000,
  percentualServicos: 60,
  percentualComercio: 40,
  pisCofinsAtual: 9.25,
  icmsAtual: 18,
  issAtual: 5,
  setor: 'geral',
};

function comoLinhas(lote: string, rotulo: string, criada: string): ProjecaoReformaRow[] {
  return montarLinhasProjecao('emp-1', rotulo, params, lote).map((l, i) => ({
    id: `${lote}-${i}`,
    created_at: criada,
    updated_at: criada,
    ano_referencia: l.ano_referencia ?? null,
    carga_atual: l.carga_atual ?? null,
    carga_projetada_iva: l.carga_projetada_iva ?? null,
    impacto_percentual: l.impacto_percentual ?? null,
    regime_atual: null,
    tem_split_payment: false,
    ano: l.ano,
    carga_percentual: l.carga_percentual,
    cbs: l.cbs ?? 0,
    ibs: l.ibs ?? 0,
    icms: l.icms ?? 0,
    ipi: 0,
    imposto_seletivo: 0,
    iss: l.iss ?? 0,
    pis_cofins: l.pis_cofins ?? 0,
    total_tributos: l.total_tributos,
    empresa_id: l.empresa_id,
    detalhes: l.detalhes ?? null,
  }));
}

describe('montarLinhasProjecao', () => {
  const linhas = montarLinhasProjecao('emp-1', 'Base', params, 'lote-1');
  const calc = projetarReforma(params);

  it('gera uma linha por ano 2026-2033 dentro das constraints da tabela', () => {
    expect(linhas.map((l) => l.ano)).toEqual([2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033]);
    for (const l of linhas) {
      expect(l.empresa_id).toBe('emp-1');
      expect(l.carga_percentual).toBeGreaterThanOrEqual(0);
      expect(l.carga_percentual).toBeLessThanOrEqual(200);
    }
  });

  it('mapeia o resultado do cálculo sem alterá-lo', () => {
    const l2030 = linhas.find((l) => l.ano === 2030);
    const p2030 = calc.projecoes.find((p) => p.ano === 2030);
    expect(l2030).toMatchObject({
      cbs: p2030?.cbs,
      ibs: p2030?.ibs,
      pis_cofins: p2030?.pisCofins,
      icms: p2030?.icms,
      iss: p2030?.iss,
      total_tributos: p2030?.totalTributos,
      carga_percentual: p2030?.cargaEfetiva,
      carga_atual: calc.cargaAtual,
      impacto_percentual: p2030?.variacaoVsAtual,
      ano_referencia: 2025,
    });
  });

  it('guarda lote, rótulo e parâmetros em detalhes', () => {
    expect(linhas[0].detalhes).toMatchObject({
      lote_id: 'lote-1',
      rotulo: 'Base',
      parametros: params,
    });
  });
});

describe('agruparProjecoes', () => {
  it('agrupa por lote, ordena anos e põe a mais recente primeiro', () => {
    const grupos = agruparProjecoes([
      ...comoLinhas('a', 'Antiga', '2026-01-01T10:00:00Z').reverse(),
      ...comoLinhas('b', 'Nova', '2026-02-01T10:00:00Z'),
    ]);
    expect(grupos.map((g) => g.rotulo)).toEqual(['Nova', 'Antiga']);
    expect(grupos[1].anos.map((a) => a.ano)).toEqual([
      2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033,
    ]);
    expect(grupos[0].parametros).toEqual(params);
  });

  it('linha sem lote vira grupo próprio sem parâmetros', () => {
    const [linha] = comoLinhas('x', 'x', '2026-03-01T00:00:00Z');
    const grupos = agruparProjecoes([{ ...linha, detalhes: null }]);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].parametros).toBeNull();
    expect(grupos[0].chave).toBe('legado:2026-03-01T00:00:00Z');
  });
});

describe('schemas', () => {
  it('rejeita nome vazio e longo demais', () => {
    expect(rotuloProjecaoSchema.safeParse('   ').success).toBe(false);
    expect(rotuloProjecaoSchema.safeParse('x'.repeat(81)).success).toBe(false);
    expect(rotuloProjecaoSchema.parse('  ok  ')).toBe('ok');
  });

  it('rejeita faturamento zero e percentuais fora de 0-100', () => {
    expect(parametrosProjecaoSchema.safeParse({ ...params, faturamentoAnual: 0 }).success).toBe(
      false
    );
    expect(parametrosProjecaoSchema.safeParse({ ...params, icmsAtual: 101 }).success).toBe(false);
    expect(parametrosProjecaoSchema.safeParse(params).success).toBe(true);
  });
});
