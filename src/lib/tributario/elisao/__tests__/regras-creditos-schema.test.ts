import { describe, expect, it } from 'vitest';
import {
  FORM_REGRA_VAZIO,
  criarRegraCreditoSchema,
  descreverNcmRegra,
  formParaPayloadRegra,
  regraParaForm,
  rotuloTipoCredito,
  type RegraCreditoFormValues,
  type RegraCreditoRow,
} from '../regras-creditos-schema';

const valido = (o: Partial<RegraCreditoFormValues> = {}): RegraCreditoFormValues => ({
  ...FORM_REGRA_VAZIO,
  codigo: 'CRD-NOVO',
  nome: 'Crédito novo',
  aliquota: '9,25',
  ...o,
});

const erros = (valores: RegraCreditoFormValues, usados: string[] = []): Record<string, string> => {
  const r = criarRegraCreditoSchema(usados).safeParse(valores);
  if (r.success) return {};
  const out: Record<string, string> = {};
  for (const i of r.error.issues) out[String(i.path[0])] ??= i.message;
  return out;
};

describe('criarRegraCreditoSchema', () => {
  it('aceita regra mínima e converte vazios em null', () => {
    const r = criarRegraCreditoSchema([]).safeParse(valido({ aliquota: '' }));
    expect(r.success).toBe(true);
    if (r.success) {
      expect(formParaPayloadRegra(r.data)).toMatchObject({
        codigo: 'CRD-NOVO',
        ncm: null,
        ncm_prefixo: null,
        cst_csosn: null,
        aliquota: null,
        tipo_credito: null,
        ativo: true,
      });
    }
  });

  it('código: obrigatório, formato e unicidade (sem diferenciar caixa)', () => {
    expect(erros(valido({ codigo: '' })).codigo).toBe('Informe o código');
    expect(erros(valido({ codigo: 'minusculo' })).codigo).toMatch(/maiúsculas/);
    expect(erros(valido(), ['crd-novo']).codigo).toBe('Já existe uma regra com este código');
    expect(erros(valido(), ['OUTRO'])).toEqual({});
  });

  it('alíquota deve estar entre 0 e 100 e aceita vírgula', () => {
    expect(erros(valido({ aliquota: '-1' })).aliquota).toBe('Não pode ser negativa');
    expect(erros(valido({ aliquota: '100,01' })).aliquota).toBe('No máximo 100%');
    expect(erros(valido({ aliquota: 'abc' })).aliquota).toBe('Informe um número');
    expect(erros(valido({ aliquota: '0' }))).toEqual({});
    expect(erros(valido({ aliquota: '100' }))).toEqual({});
    const r = criarRegraCreditoSchema([]).safeParse(valido({ aliquota: '9,25' }));
    expect(r.success && r.data.aliquota).toBe(9.25);
  });

  it('NCM exato e prefixo reutilizam o validador de NCM', () => {
    expect(erros(valido({ ncm: '3923' })).ncm).toBe('NCM deve ter 8 dígitos');
    expect(erros(valido({ ncmPrefixo: '3' })).ncmPrefixo).toMatch(/2 a 8/);
    const r = criarRegraCreditoSchema([]).safeParse(valido({ ncm: '3923.50.00' }));
    expect(r.success && r.data.ncm).toBe('39235000');
  });

  it('prefixo precisa ser o início do NCM exato quando ambos informados', () => {
    expect(erros(valido({ ncm: '39235000', ncmPrefixo: '4819' })).ncmPrefixo).toMatch(/início/);
    expect(erros(valido({ ncm: '39235000', ncmPrefixo: '3923' }))).toEqual({});
  });

  it('CST/CSOSN: 2 ou 3 dígitos', () => {
    expect(erros(valido({ cstCsosn: '6' })).cstCsosn).toMatch(/CST/);
    expect(erros(valido({ cstCsosn: '500' }))).toEqual({});
  });
});

describe('mapeamento banco <-> formulário', () => {
  const row: RegraCreditoRow = {
    id: 'r1',
    codigo: 'CRD-ICMS-ST',
    nome: 'ICMS-ST',
    descricao: null,
    ncm: '00000000',
    ncm_prefixo: null,
    cst_csosn: '60',
    metodologia: 'Apuração mensal',
    fundamento_legal: 'Art. 166 CTN',
    base_legal: null,
    aliquota: 9.25,
    tipo_credito: null,
    ativo: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };

  it('curinga histórico 00000000 vira "qualquer NCM" no formulário e na descrição', () => {
    expect(regraParaForm(row)).toMatchObject({ ncm: '', cstCsosn: '60', aliquota: '9,25' });
    expect(descreverNcmRegra(row)).toBe('Qualquer NCM');
  });

  it('descreve NCM exato e prefixo', () => {
    expect(descreverNcmRegra({ ncm: '39235000', ncm_prefixo: null })).toBe('3923.50.00');
    expect(descreverNcmRegra({ ncm: null, ncm_prefixo: '3923' })).toBe('3923*');
  });

  it('ida e volta preserva os dados', () => {
    const r = criarRegraCreditoSchema([]).safeParse(regraParaForm(row));
    expect(r.success).toBe(true);
    if (r.success)
      expect(formParaPayloadRegra(r.data)).toMatchObject({ aliquota: 9.25, cst_csosn: '60' });
  });

  it('rótulo do tipo de crédito', () => {
    expect(rotuloTipoCredito(null)).toBe('Não informado');
    expect(rotuloTipoCredito('PIS_COFINS')).toBe('PIS/COFINS');
    expect(rotuloTipoCredito('Outro texto')).toBe('Outro texto');
  });
});
