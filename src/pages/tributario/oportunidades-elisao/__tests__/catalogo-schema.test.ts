import { describe, it, expect } from 'vitest';
import {
  FORM_VAZIO,
  criarEstrategiaSchema,
  estrategiaParaForm,
  formParaPayload,
  formatarRequisitos,
  type EstrategiaFormValues,
  type EstrategiaRow,
} from '../catalogo/catalogo-schema';
import { FILTROS_INICIAIS, filtrarEstrategias } from '../catalogo/catalogo-filtros';

const valido: EstrategiaFormValues = {
  ...FORM_VAZIO,
  codigo: 'NOVA_ESTRATEGIA',
  nome: 'Nova estratégia',
  categoria: 'INCENTIVO',
  regimes: ['REAL'],
  economiaPercentual: '12,5',
  risco: 'BAIXO',
};

const linha = (o: Partial<EstrategiaRow> = {}): EstrategiaRow => ({
  id: 'id-1',
  codigo: 'JCP',
  nome: 'Juros sobre Capital Próprio',
  categoria: 'SOCIETARIO',
  descricao: 'Pagamento de JCP aos sócios',
  regimes_aplicaveis: ['REAL'],
  economia_estimada_percentual: 0.19,
  risco: 'BAIXO',
  base_legal: 'Lei 9.249/95 art. 9º',
  requisitos: { prazo_meses: 1, custo_estimado: 0 },
  ativo: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...o,
});

describe('criarEstrategiaSchema', () => {
  it('aceita um formulário válido e converte economia % para fração', () => {
    const r = criarEstrategiaSchema([]).safeParse(valido);
    expect(r.success).toBe(true);
    if (r.success) {
      const p = formParaPayload(r.data);
      expect(p.economia_estimada_percentual).toBe(0.125);
      expect(p.categoria).toBe('INCENTIVO');
      expect(p.descricao).toBeNull();
      expect(p.requisitos).toEqual({});
    }
  });

  it('rejeita código já existente (sem diferenciar caixa)', () => {
    const r = criarEstrategiaSchema(['nova_estrategia']).safeParse(valido);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toMatch(/Já existe/);
  });

  it('rejeita risco fora do enum, economia negativa/não numérica/acima de 100', () => {
    const s = criarEstrategiaSchema([]);
    expect(s.safeParse({ ...valido, risco: 'CRITICO' }).success).toBe(false);
    expect(s.safeParse({ ...valido, economiaPercentual: '-1' }).success).toBe(false);
    expect(s.safeParse({ ...valido, economiaPercentual: 'abc' }).success).toBe(false);
    expect(s.safeParse({ ...valido, economiaPercentual: '101' }).success).toBe(false);
    expect(s.safeParse({ ...valido, economiaPercentual: '0' }).success).toBe(true);
    expect(s.safeParse({ ...valido, economiaPercentual: '' }).success).toBe(true);
  });

  it('exige regime, código no formato e requisitos como objeto JSON', () => {
    const s = criarEstrategiaSchema([]);
    expect(s.safeParse({ ...valido, regimes: [] }).success).toBe(false);
    expect(s.safeParse({ ...valido, regimes: ['XYZ'] }).success).toBe(false);
    expect(s.safeParse({ ...valido, codigo: 'minusculo x' }).success).toBe(false);
    expect(s.safeParse({ ...valido, requisitos: '[1]' }).success).toBe(false);
    expect(s.safeParse({ ...valido, requisitos: '{quebrado' }).success).toBe(false);
    expect(s.safeParse({ ...valido, requisitos: '{"a":1}' }).success).toBe(true);
  });
});

describe('mapeamento banco <-> formulário', () => {
  it('estrategiaParaForm converte fração em % e requisitos em JSON', () => {
    const f = estrategiaParaForm(linha());
    expect(f.economiaPercentual).toBe('19');
    expect(JSON.parse(f.requisitos)).toEqual({ prazo_meses: 1, custo_estimado: 0 });
    expect(f.categoria).toBe('SOCIETARIO');
  });

  it('ida e volta preserva os dados', () => {
    const row = linha({ categoria: null, economia_estimada_percentual: null, descricao: null });
    const r = criarEstrategiaSchema([]).safeParse(estrategiaParaForm(row));
    expect(r.success).toBe(true);
    if (r.success) {
      const p = formParaPayload(r.data);
      expect(p.categoria).toBeNull();
      expect(p.economia_estimada_percentual).toBeNull();
      expect(p.requisitos).toEqual(row.requisitos);
    }
  });
});

describe('formatarRequisitos', () => {
  it('rotula chaves conhecidas, achata objetos e formata números', () => {
    const l = formatarRequisitos({
      formula: 'a × b',
      prazo_meses: 6,
      custo_estimado: 15000,
      criterios: { receita_minima: 5000000, sempre_aplicavel: true, cnae_prefixos: ['62', '72'] },
    });
    const m = Object.fromEntries(l.map((x) => [x.rotulo, x.valor]));
    expect(m['Fórmula']).toBe('a × b');
    expect(m['Prazo (meses)']).toBe('6');
    expect(m['Custo estimado']).toMatch(/15\.000/);
    expect(m['Critérios · Receita minima']).toMatch(/5\.000\.000/);
    expect(m['Critérios · Sempre aplicavel']).toBe('Sim');
    expect(m['Critérios · Cnae prefixos']).toBe('62, 72');
  });

  it('devolve vazio para objeto vazio ou valor não-objeto', () => {
    expect(formatarRequisitos({})).toEqual([]);
    expect(formatarRequisitos(null)).toEqual([]);
  });
});

describe('filtrarEstrategias', () => {
  const lista = [
    linha(),
    linha({
      id: '2',
      codigo: 'LEI_BEM',
      nome: 'Lei do Bem',
      categoria: 'INCENTIVO',
      risco: 'MEDIO',
    }),
    linha({ id: '3', codigo: 'X', nome: 'Inativa', categoria: null, ativo: false }),
  ];
  it('filtra por busca sem acento, categoria, risco e status', () => {
    expect(
      filtrarEstrategias(lista, { ...FILTROS_INICIAIS, busca: 'capital proprio' })
    ).toHaveLength(1);
    expect(filtrarEstrategias(lista, { ...FILTROS_INICIAIS, categoria: 'INCENTIVO' })).toHaveLength(
      1
    );
    expect(filtrarEstrategias(lista, { ...FILTROS_INICIAIS, categoria: 'sem' })).toHaveLength(1);
    expect(filtrarEstrategias(lista, { ...FILTROS_INICIAIS, risco: 'MEDIO' })[0].codigo).toBe(
      'LEI_BEM'
    );
    expect(filtrarEstrategias(lista, { ...FILTROS_INICIAIS, status: 'inativas' })[0].codigo).toBe(
      'X'
    );
    expect(filtrarEstrategias(lista, { ...FILTROS_INICIAIS, status: 'ativas' })).toHaveLength(2);
  });
});
