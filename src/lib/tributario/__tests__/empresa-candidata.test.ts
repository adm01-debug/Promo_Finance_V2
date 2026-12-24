import { describe, expect, it } from 'vitest';
import {
  AVISO_REGIME_AUSENTE,
  creditoIcmsValido,
  empresasParaCandidatas,
  rbt12Valido,
  regimeTributarioValido,
} from '../empresa-candidata';

describe('regimeTributarioValido', () => {
  it('aceita os três regimes do union', () => {
    expect(regimeTributarioValido('simples_nacional')).toBe('simples_nacional');
    expect(regimeTributarioValido('lucro_presumido')).toBe('lucro_presumido');
    expect(regimeTributarioValido('lucro_real')).toBe('lucro_real');
  });

  it('rejeita nulo, vazio e texto fora do union', () => {
    expect(regimeTributarioValido(null)).toBeNull();
    expect(regimeTributarioValido(undefined)).toBeNull();
    expect(regimeTributarioValido('')).toBeNull();
    expect(regimeTributarioValido('Lucro Real')).toBeNull();
  });
});

describe('rbt12Valido', () => {
  it('repassa receita positiva e finita', () => {
    expect(rbt12Valido(1_200_000)).toBe(1_200_000);
    expect(rbt12Valido(0.01)).toBe(0.01);
  });

  it('trata zero como ausente: a coluna é NOT NULL DEFAULT 0', () => {
    expect(rbt12Valido(0)).toBeUndefined();
  });

  it('rejeita nulo, negativo, infinito e NaN', () => {
    expect(rbt12Valido(null)).toBeUndefined();
    expect(rbt12Valido(undefined)).toBeUndefined();
    expect(rbt12Valido(-500)).toBeUndefined();
    expect(rbt12Valido(Number.POSITIVE_INFINITY)).toBeUndefined();
    expect(rbt12Valido(Number.NaN)).toBeUndefined();
  });
});

describe('creditoIcmsValido', () => {
  it('preserva zero: informado e zerado ? diferente de nunca informado', () => {
    expect(creditoIcmsValido(0)).toBe(0);
  });

  it('repassa saldo credor positivo', () => {
    expect(creditoIcmsValido(48_500.75)).toBe(48_500.75);
  });

  it('rejeita nulo, negativo, infinito e NaN', () => {
    expect(creditoIcmsValido(null)).toBeUndefined();
    expect(creditoIcmsValido(undefined)).toBeUndefined();
    expect(creditoIcmsValido(-1)).toBeUndefined();
    expect(creditoIcmsValido(Number.POSITIVE_INFINITY)).toBeUndefined();
    expect(creditoIcmsValido(Number.NaN)).toBeUndefined();
  });
});

describe('empresasParaCandidatas', () => {
  it('usa o regime real e não gera aviso quando está cadastrado', () => {
    const { candidatas, avisos } = empresasParaCandidatas([
      {
        id: 'e1',
        razao_social: 'Promo Brindes LTDA',
        nome_fantasia: 'Promo',
        cnpj: '12.345.678/0001-90',
        regime_tributario: 'simples_nacional',
      },
    ]);

    expect(candidatas).toHaveLength(1);
    expect(candidatas[0]).toMatchObject({
      id: 'e1',
      nome: 'Promo',
      cnpj: '12.345.678/0001-90',
      regime: 'simples_nacional',
      ativa: true,
    });
    expect(avisos).toEqual({});
  });

  it('cai em lucro_real COM aviso quando o regime não está cadastrado', () => {
    const { candidatas, avisos } = empresasParaCandidatas([
      { id: 'e2', razao_social: 'Sem Regime SA', regime_tributario: null },
      { id: 'e3', razao_social: 'Regime Estranho ME', regime_tributario: 'mei' },
    ]);

    expect(candidatas.map((c) => c.regime)).toEqual(['lucro_real', 'lucro_real']);
    expect(avisos).toEqual({ e2: AVISO_REGIME_AUSENTE, e3: AVISO_REGIME_AUSENTE });
  });

  it('preserva inativa e usa razão social quando não há nome fantasia', () => {
    const { candidatas } = empresasParaCandidatas([
      { id: 'e4', razao_social: 'Inativa LTDA', ativo: false, regime_tributario: 'lucro_real' },
    ]);

    expect(candidatas[0].nome).toBe('Inativa LTDA');
    expect(candidatas[0].ativa).toBe(false);
  });

  it('não perde empresa alguma: uma candidata por empresa de entrada', () => {
    const entradas = Array.from({ length: 5 }, (_, i) => ({
      id: `e${i}`,
      razao_social: `Empresa ${i}`,
      regime_tributario: 'lucro_presumido',
    }));

    expect(empresasParaCandidatas(entradas).candidatas).toHaveLength(5);
  });

  it('repassa rbt12 informado e omite o zero da coluna DEFAULT 0', () => {
    const { candidatas } = empresasParaCandidatas([
      {
        id: 'e5',
        razao_social: 'Com RBT12',
        regime_tributario: 'simples_nacional',
        rbt12: 900_000,
      },
      { id: 'e6', razao_social: 'Sem RBT12', regime_tributario: 'simples_nacional', rbt12: 0 },
    ]);

    expect(candidatas[0].rbt12).toBe(900_000);
    expect(candidatas[1].rbt12).toBeUndefined();
  });

  it('lista vazia devolve candidatas vazias e nenhum aviso', () => {
    expect(empresasParaCandidatas([])).toEqual({ candidatas: [], avisos: {} });
  });

  it('repassa o crédito de ICMS cadastrado para o motor de recomendação', () => {
    const { candidatas } = empresasParaCandidatas([
      {
        id: 'e-cred',
        razao_social: 'Promo Brindes LTDA',
        regime_tributario: 'lucro_presumido',
        credito_icms: 32_000,
      },
      {
        id: 'e-semcred',
        razao_social: 'Outra LTDA',
        regime_tributario: 'lucro_presumido',
        credito_icms: null,
      },
    ]);

    expect(candidatas[0].creditoIcms).toBe(32_000);
    expect(candidatas[1].creditoIcms).toBeUndefined();
  });
});
