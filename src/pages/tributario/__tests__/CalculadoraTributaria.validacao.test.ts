import { describe, it, expect } from 'vitest';
import { DEFAULT_INPUT, validarCampos } from '../CalculadoraTributaria.helpers';

describe('validarCampos (calculadora)', () => {
  it('aceita os valores padrão e lucro contábil negativo', () => {
    expect(validarCampos({ ...DEFAULT_INPUT, lucroContabil: -10_000 })).toEqual([]);
  });

  it('recusa alíquota digitada em percentual e % de serviços acima de 100', () => {
    const erros = validarCampos({ ...DEFAULT_INPUT, aliquotaIcms: 18, percentualServicos: 150 });
    expect(erros).toHaveLength(2);
    expect(erros.join(' ')).toMatch(/ICMS/);
    expect(erros.join(' ')).toMatch(/% Serviços/);
  });
});
