import { describe, expect, it } from 'vitest';
import {
  aplicarRegraAoCredito,
  calcularCreditoRegra,
  casarRegraComItem,
  filtrarRegrasCredito,
  FILTROS_REGRAS_INICIAIS,
  normalizarNcmRegra,
  normalizarPrefixoNcm,
  regrasQueCasam,
  selecionarRegra,
  validarCstCsosnRegra,
  validarNcmExatoRegra,
  validarPrefixoNcmRegra,
  type RegraCreditoCalculavel,
  type RegraCreditoFiltravel,
} from '../regras-creditos';

type Regra = RegraCreditoCalculavel & RegraCreditoFiltravel;

const regra = (o: Partial<Regra> & Pick<Regra, 'id' | 'codigo'>): Regra => ({
  nome: o.codigo,
  ncm: null,
  ncm_prefixo: null,
  cst_csosn: null,
  aliquota: null,
  metodologia: null,
  descricao: null,
  fundamento_legal: null,
  base_legal: null,
  tipo_credito: null,
  ativo: true,
  ...o,
});

// Catálogo vigente em produção (SELECT em elisao_regras_creditos, 2026-12-09): é o
// conjunto "já existente" contra o qual o casamento precisa se comportar de forma estável.
const CATALOGO_PRODUCAO: Regra[] = [
  regra({
    id: '73f9',
    codigo: 'CRD-ICMS-ST',
    nome: 'Crédito de ICMS sobre Substituição Tributária',
    ncm: '00000000',
    cst_csosn: '60',
    aliquota: 18,
  }),
  regra({
    id: '588c',
    codigo: 'CRD-PIS-COFINS-INS',
    nome: 'Crédito PIS/COFINS sobre Insumos',
    ncm: '39235000',
    cst_csosn: '50',
    aliquota: 9.25,
  }),
  regra({
    id: '2168',
    codigo: 'CRD-IPI-EXPORT',
    ncm: '00000000',
    cst_csosn: '50',
    aliquota: 5,
  }),
  regra({
    id: 'd899',
    codigo: 'CRD-ICMS-ENERGIA',
    ncm: '27160000',
    cst_csosn: '00',
    aliquota: 18,
  }),
  regra({
    id: '2730',
    codigo: 'CRD-CBS-TRANSICAO',
    ncm: '00000000',
    cst_csosn: '00',
    aliquota: 12,
  }),
];

describe('normalização e validação de NCM/CST da regra', () => {
  it('NCM exato: 8 dígitos, com ou sem máscara; curinga e inválido viram null', () => {
    expect(normalizarNcmRegra('3923.50.00')).toBe('39235000');
    expect(normalizarNcmRegra('39235000')).toBe('39235000');
    expect(normalizarNcmRegra('00000000')).toBeNull();
    expect(normalizarNcmRegra('3923')).toBeNull();
    expect(normalizarNcmRegra(null)).toBeNull();
  });

  it('prefixo: 2 a 8 dígitos', () => {
    expect(normalizarPrefixoNcm('39.23')).toBe('3923');
    expect(normalizarPrefixoNcm('3')).toBeNull();
    expect(normalizarPrefixoNcm('392350001')).toBeNull();
  });

  it('mensagens de validação do formulário', () => {
    expect(validarNcmExatoRegra('')).toBeNull();
    expect(validarNcmExatoRegra('3923.50.00')).toBeNull();
    expect(validarNcmExatoRegra('3923')).toBe('NCM deve ter 8 dígitos');
    expect(validarNcmExatoRegra('abc')).toMatch(/apenas dígitos/);
    expect(validarPrefixoNcmRegra('')).toBeNull();
    expect(validarPrefixoNcmRegra('3923')).toBeNull();
    expect(validarPrefixoNcmRegra('3')).toMatch(/2 a 8/);
    expect(validarCstCsosnRegra('')).toBeNull();
    expect(validarCstCsosnRegra('60')).toBeNull();
    expect(validarCstCsosnRegra('500')).toBeNull();
    expect(validarCstCsosnRegra('6')).toMatch(/CST/);
    expect(validarCstCsosnRegra('A1')).toMatch(/CST/);
  });
});

describe('casarRegraComItem', () => {
  it('regra inativa nunca casa', () => {
    const r = regra({ id: '1', codigo: 'A', ativo: false });
    expect(casarRegraComItem(r, { ncm: '39235000', cst_csosn: '50' })).toBeNull();
  });

  it('NCM exato exige igualdade (aceita máscara no item)', () => {
    const r = regra({ id: '1', codigo: 'A', ncm: '39235000' });
    expect(casarRegraComItem(r, { ncm: '3923.50.00', cst_csosn: null })?.especificidade).toBe(
      'ncm_exato'
    );
    expect(casarRegraComItem(r, { ncm: '39239000', cst_csosn: null })).toBeNull();
    expect(casarRegraComItem(r, { ncm: null, cst_csosn: null })).toBeNull();
  });

  it('prefixo casa pelo início do NCM', () => {
    const r = regra({ id: '1', codigo: 'A', ncm_prefixo: '3923' });
    expect(casarRegraComItem(r, { ncm: '39235000', cst_csosn: null })?.especificidade).toBe(
      'prefixo'
    );
    expect(casarRegraComItem(r, { ncm: '48191000', cst_csosn: null })).toBeNull();
  });

  it('CST/CSOSN exigido e ausente no item não casa', () => {
    const r = regra({ id: '1', codigo: 'A', cst_csosn: '60' });
    expect(casarRegraComItem(r, { ncm: '39235000', cst_csosn: '60' })).not.toBeNull();
    expect(casarRegraComItem(r, { ncm: '39235000', cst_csosn: '50' })).toBeNull();
    expect(casarRegraComItem(r, { ncm: '39235000', cst_csosn: null })).toBeNull();
  });

  it('regra sem restrição é genérica e casa com qualquer item', () => {
    const r = regra({ id: '1', codigo: 'A' });
    expect(casarRegraComItem(r, { ncm: null, cst_csosn: null })?.especificidade).toBe('generica');
  });

  it('NCM exato e prefixo juntos: ambos precisam casar', () => {
    const r = regra({ id: '1', codigo: 'A', ncm: '39235000', ncm_prefixo: '4819' });
    expect(casarRegraComItem(r, { ncm: '39235000', cst_csosn: null })).toBeNull();
  });
});

describe('selecionarRegra', () => {
  const regras = [
    regra({ id: 'g', codigo: 'GENERICA' }),
    regra({ id: 'p2', codigo: 'PREF2', ncm_prefixo: '39' }),
    regra({ id: 'p4', codigo: 'PREF4', ncm_prefixo: '3923' }),
    regra({ id: 'e', codigo: 'EXATA', ncm: '39235000' }),
    regra({ id: 'ec', codigo: 'EXATA-CST', ncm: '39235000', cst_csosn: '50' }),
  ];

  it('prefere NCM exato > prefixo mais longo > prefixo curto > genérica', () => {
    const ordem = regrasQueCasam(regras, { ncm: '39235000', cst_csosn: '50' }).map(
      (m) => m.regra.id
    );
    expect(ordem).toEqual(['ec', 'e', 'p4', 'p2', 'g']);
  });

  it('CST desempata regras de mesma especificidade de NCM', () => {
    expect(selecionarRegra(regras, { ncm: '39235000', cst_csosn: '50' })?.regra.id).toBe('ec');
    expect(selecionarRegra(regras, { ncm: '39235000', cst_csosn: '00' })?.regra.id).toBe('e');
  });

  it('empate total desempata pelo código (determinístico)', () => {
    const r = [
      regra({ id: 'b', codigo: 'B', ncm_prefixo: '39' }),
      regra({ id: 'a', codigo: 'A', ncm_prefixo: '39' }),
    ];
    expect(selecionarRegra(r, { ncm: '39235000', cst_csosn: null })?.regra.id).toBe('a');
  });

  it('sem regra aplicável devolve null', () => {
    expect(selecionarRegra([], { ncm: '39235000', cst_csosn: '50' })).toBeNull();
  });
});

describe('regressão: catálogo vigente em produção', () => {
  it('NCM 3923.50.00 com CST 50 casa a regra de insumos PIS/COFINS (exata) e não a de IPI', () => {
    const m = selecionarRegra(CATALOGO_PRODUCAO, { ncm: '39235000', cst_csosn: '50' });
    expect(m?.regra.codigo).toBe('CRD-PIS-COFINS-INS');
    expect(m?.especificidade).toBe('ncm_exato');
  });

  it('item com CST 60 em NCM qualquer cai na regra curinga de ICMS-ST', () => {
    const m = selecionarRegra(CATALOGO_PRODUCAO, { ncm: '48191000', cst_csosn: '60' });
    expect(m?.regra.codigo).toBe('CRD-ICMS-ST');
    expect(m?.especificidade).toBe('generica');
  });

  it('energia elétrica (2716.00.00, CST 00) ganha da curinga CBS/IBS de mesmo CST', () => {
    const m = selecionarRegra(CATALOGO_PRODUCAO, { ncm: '27160000', cst_csosn: '00' });
    expect(m?.regra.codigo).toBe('CRD-ICMS-ENERGIA');
  });

  it('CST sem regra no catálogo (ex.: 20) não casa nenhuma regra', () => {
    expect(selecionarRegra(CATALOGO_PRODUCAO, { ncm: '48191000', cst_csosn: '20' })).toBeNull();
    expect(selecionarRegra(CATALOGO_PRODUCAO, { ncm: '48191000', cst_csosn: null })).toBeNull();
  });

  it('desativar a regra específica devolve a seleção para a curinga do mesmo CST', () => {
    const sem = CATALOGO_PRODUCAO.map((r) =>
      r.codigo === 'CRD-PIS-COFINS-INS' ? { ...r, ativo: false } : r
    );
    expect(selecionarRegra(sem, { ncm: '39235000', cst_csosn: '50' })?.regra.codigo).toBe(
      'CRD-IPI-EXPORT'
    );
  });
});

describe('calcularCreditoRegra', () => {
  it('base x alíquota com 2 casas', () => {
    expect(calcularCreditoRegra(1000, 9.25)).toBe(92.5);
    expect(calcularCreditoRegra(333.33, 18)).toBe(60);
    expect(calcularCreditoRegra(1.005, 100)).toBe(1.01);
  });

  it('sem alíquota devolve null; base inválida ou negativa devolve 0', () => {
    expect(calcularCreditoRegra(1000, null)).toBeNull();
    expect(calcularCreditoRegra(0, 18)).toBe(0);
    expect(calcularCreditoRegra(-5, 18)).toBe(0);
    expect(calcularCreditoRegra(Number.NaN, 18)).toBe(0);
  });
});

describe('aplicarRegraAoCredito', () => {
  it('registra regra, metodologia da regra e crédito recalculado', () => {
    const r = aplicarRegraAoCredito({ ncm: '39235000', cst_csosn: '50', valor_base: 2000 }, [
      { ...CATALOGO_PRODUCAO[1]!, metodologia: 'Apuração pelo regime não-cumulativo' },
    ]);
    expect(r).toEqual({
      regra_id: '588c',
      metodologia_aplicada: 'Apuração pelo regime não-cumulativo',
      valor_credito_calculado: 185,
      especificidade: 'ncm_exato',
    });
  });

  it('sem metodologia usa o nome; sem base mantém o valor atual (null)', () => {
    const r = aplicarRegraAoCredito(
      { ncm: '48191000', cst_csosn: '60', valor_base: 0 },
      CATALOGO_PRODUCAO
    );
    expect(r?.metodologia_aplicada).toBe('Crédito de ICMS sobre Substituição Tributária');
    expect(r?.valor_credito_calculado).toBeNull();
  });

  it('nenhuma regra casa: null', () => {
    expect(
      aplicarRegraAoCredito(
        { ncm: '48191000', cst_csosn: '20', valor_base: 100 },
        CATALOGO_PRODUCAO
      )
    ).toBeNull();
  });
});

describe('filtrarRegrasCredito', () => {
  const regras = [
    regra({
      id: '1',
      codigo: 'CRD-ICMS-ST',
      nome: 'Crédito de ICMS sobre Substituição Tributária',
      tipo_credito: 'ICMS',
      cst_csosn: '60',
    }),
    regra({
      id: '2',
      codigo: 'CRD-PIS',
      nome: 'Crédito PIS/COFINS',
      tipo_credito: 'PIS_COFINS',
      ncm: '39235000',
      fundamento_legal: 'Lei 10.637/02',
      ativo: false,
    }),
    regra({ id: '3', codigo: 'CRD-X', nome: 'Sem tipo', ncm_prefixo: '4819' }),
  ];

  it('sem filtros devolve tudo', () => {
    expect(filtrarRegrasCredito(regras, FILTROS_REGRAS_INICIAIS)).toHaveLength(3);
  });

  it('busca ignora acento/caixa e olha código, nome e fundamento', () => {
    const f = (busca: string) =>
      filtrarRegrasCredito(regras, { ...FILTROS_REGRAS_INICIAIS, busca }).map((r) => r.id);
    expect(f('substituicao')).toEqual(['1']);
    expect(f('10.637')).toEqual(['2']);
    expect(f('crd-x')).toEqual(['3']);
  });

  it('busca por dígitos encontra NCM exato e prefixo (com máscara)', () => {
    const f = (busca: string) =>
      filtrarRegrasCredito(regras, { ...FILTROS_REGRAS_INICIAIS, busca }).map((r) => r.id);
    expect(f('3923.50')).toEqual(['2']);
    expect(f('4819')).toEqual(['3']);
  });

  it('filtros de status e tipo', () => {
    expect(
      filtrarRegrasCredito(regras, { ...FILTROS_REGRAS_INICIAIS, status: 'ativas' }).map(
        (r) => r.id
      )
    ).toEqual(['1', '3']);
    expect(
      filtrarRegrasCredito(regras, { ...FILTROS_REGRAS_INICIAIS, status: 'inativas' }).map(
        (r) => r.id
      )
    ).toEqual(['2']);
    expect(
      filtrarRegrasCredito(regras, { ...FILTROS_REGRAS_INICIAIS, tipo: 'ICMS' }).map((r) => r.id)
    ).toEqual(['1']);
    expect(
      filtrarRegrasCredito(regras, { ...FILTROS_REGRAS_INICIAIS, tipo: 'sem' }).map((r) => r.id)
    ).toEqual(['3']);
  });
});
