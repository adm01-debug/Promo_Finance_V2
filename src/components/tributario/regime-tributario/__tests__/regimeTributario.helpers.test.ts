import { describe, it, expect } from 'vitest';
import {
  alteraCadastroDaEmpresa,
  formatarData,
  formatarPercentual,
  normalizarRegime,
  regimeCanonico,
  validarFormulario,
  type RegimeFormValues,
} from '../regimeTributario.helpers';

const base: RegimeFormValues = {
  regime: 'lucro_presumido',
  reducao_cbs: '',
  reducao_ibs: '',
  data_inicio: '2027-01-01',
  ativo: true,
};

describe('regimeTributario.helpers', () => {
  it('normaliza o nome como o trigger sync_regime_tributario_empresa', () => {
    expect(normalizarRegime('  Simples   Nacional ')).toBe('simples_nacional');
    expect(regimeCanonico('Lucro Presumido')).toBe('lucro_presumido');
    expect(regimeCanonico('MEI')).toBe('mei');
    expect(regimeCanonico('Lucro Arbitrado')).toBeUndefined();
  });

  it('só registro ativo com regime padrão altera o cadastro da empresa', () => {
    expect(alteraCadastroDaEmpresa('Lucro Real', true)).toBe(true);
    expect(alteraCadastroDaEmpresa('Lucro Real', false)).toBe(false);
    expect(alteraCadastroDaEmpresa('Lucro Arbitrado', true)).toBe(false);
  });

  it('valida e converte o formulário em payload (percentuais vazios viram null)', () => {
    const r = validarFormulario({ ...base, reducao_cbs: '60,5', reducao_ibs: '' });
    expect(r).toEqual({
      payload: {
        regime_nome: 'Lucro Presumido',
        reducao_cbs: 60.5,
        reducao_ibs: null,
        data_inicio: '2027-01-01',
        ativo: true,
      },
    });
  });

  it('rejeita regime vazio, percentual fora de 0-100 e data ausente', () => {
    const r = validarFormulario({
      ...base,
      regime: '',
      reducao_cbs: '101',
      reducao_ibs: '-1',
      data_inicio: '',
    });
    expect(r.payload).toBeUndefined();
    expect(r.erros?.regime).toBeTruthy();
    expect(r.erros?.reducao_cbs).toMatch(/0 e 100/);
    expect(r.erros?.reducao_ibs).toMatch(/0 e 100/);
    expect(r.erros?.data_inicio).toBeTruthy();
  });

  it('formata data e percentual', () => {
    expect(formatarData('2027-01-05')).toBe('05/01/2027');
    expect(formatarData(null)).toBe('—');
    expect(formatarPercentual(12.5)).toBe('12,5%');
    expect(formatarPercentual(null)).toBe('—');
  });
});
