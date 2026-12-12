import { describe, expect, it } from 'vitest';
import {
  MAPEAMENTO_EXTRATO_PADRAO,
  lerMapeamentoExtrato,
  mesclarMapeamentoExtrato,
} from '../conciliacao-extrato-mapeamento';

describe('mapeamento de extrato por conta', () => {
  it('cai no padrão quando a conta nunca salvou mapeamento', () => {
    expect(lerMapeamentoExtrato(null)).toEqual(MAPEAMENTO_EXTRATO_PADRAO);
    expect(lerMapeamentoExtrato({ tolerancia_centavos: 0.5 })).toEqual(MAPEAMENTO_EXTRATO_PADRAO);
  });

  it('lê o mapeamento salvo dentro de configuracoes_conciliacao', () => {
    const config = { mapeamento_extrato: { data: 'Dt. Balancete', valor: 'Vlr.' } };
    expect(lerMapeamentoExtrato(config)).toEqual({
      ...MAPEAMENTO_EXTRATO_PADRAO,
      data: 'Dt. Balancete',
      valor: 'Vlr.',
    });
  });

  it('preserva a configuração de conciliação ao salvar o mapeamento', () => {
    const config = { tolerancia_centavos: 0.5, aceite_automatico: true };
    expect(mesclarMapeamentoExtrato(config, { data: 'Data' })).toEqual({
      tolerancia_centavos: 0.5,
      aceite_automatico: true,
      mapeamento_extrato: { data: 'Data' },
    });
  });

  it('cria a configuração do zero quando a conta não tem json', () => {
    expect(mesclarMapeamentoExtrato(null, { data: 'Data' })).toEqual({
      mapeamento_extrato: { data: 'Data' },
    });
  });
});
