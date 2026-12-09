import { describe, expect, it } from 'vitest';
import type { Tables } from '@/integrations/supabase/types';
import {
  BASE_LEGAL_REGIME,
  STATUS_SIMULACAO,
  TIPO_SIMULACAO_REGIMES,
  calcularHashInputs,
  compararSimulacoes,
  executarSimulacaoRegimes,
  extrairInputs,
  intervaloPagina,
  lerSimulacao,
  montarLinhaSimulacao,
  normalizarInputs,
  regimeDeEnumDb,
  regimeParaEnumDb,
  totalPaginas,
  type InputsSimulacao,
} from '../simulacoes-historico';
import { canonicalizar, sha256Hex } from '../simulacoes-hash';
import { VERSAO_MOTOR_TRIBUTARIO } from '../versao';
import type { ParametrosSimulacao, RegimeTributario } from '../types';

const PARAMS: ParametrosSimulacao = {
  faturamentoAnual: 1_200_000,
  margemLucro: 15,
  percentualServicos: 40,
  folhaAnual: 240_000,
  comprasComCredito: 300_000,
  despesasOperacionais: 100_000,
};

const OPCOES = { anoReferencia: 2026, mesReferencia: 6, regimeAtual: null } as const;

function inputs(
  extra: Partial<ParametrosSimulacao> = {},
  regimeAtual: RegimeTributario | null = null
) {
  return normalizarInputs({ ...PARAMS, ...extra }, { ...OPCOES, regimeAtual });
}

function linhaComoRow(i: InputsSimulacao, id = 'sim-1'): Tables<'simulacoes'> {
  const insert = montarLinhaSimulacao(i, executarSimulacaoRegimes(i), {
    empresaId: 'emp-1',
    userId: 'user-1',
  });
  return {
    id,
    created_at: '2026-06-10T12:00:00Z',
    updated_at: '2026-06-10T12:00:00Z',
    ...insert,
  } as unknown as Tables<'simulacoes'>;
}

describe('sha256Hex', () => {
  it('bate com os vetores de teste do NIST', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'
    );
  });

  it('trata UTF-8 multibyte', () => {
    expect(sha256Hex('simulação')).toMatch(/^[0-9a-f]{64}$/);
    expect(sha256Hex('simulação')).not.toBe(sha256Hex('simulacao'));
  });
});

describe('canonicalizar', () => {
  it('ignora a ordem das chaves e omite undefined', () => {
    expect(canonicalizar({ b: 1, a: { d: 2, c: undefined } })).toBe(
      canonicalizar({ a: { d: 2 }, b: 1 })
    );
  });

  it('normaliza -0 e números não finitos', () => {
    expect(canonicalizar({ x: -0 })).toBe(canonicalizar({ x: 0 }));
    expect(canonicalizar({ x: NaN })).toBe('{"x":null}');
  });

  it('preserva a ordem dos arrays', () => {
    expect(canonicalizar([1, 2])).not.toBe(canonicalizar([2, 1]));
  });
});

describe('hash dos inputs', () => {
  it('é determinístico e independe da ordem das chaves', () => {
    const a = calcularHashInputs(inputs());
    const b = calcularHashInputs(
      normalizarInputs(
        {
          despesasOperacionais: 100_000,
          comprasComCredito: 300_000,
          folhaAnual: 240_000,
          percentualServicos: 40,
          margemLucro: 15,
          faturamentoAnual: 1_200_000,
        },
        { ...OPCOES }
      )
    );
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it('muda quando qualquer input relevante muda', () => {
    const base = calcularHashInputs(inputs());
    expect(calcularHashInputs(inputs({ faturamentoAnual: 1_200_001 }))).not.toBe(base);
    expect(calcularHashInputs(inputs({}, 'lucro_real'))).not.toBe(base);
    expect(
      calcularHashInputs(
        normalizarInputs(PARAMS, { anoReferencia: 2026, mesReferencia: 7, regimeAtual: null })
      )
    ).not.toBe(base);
  });

  it('ignora campos extras das linhas do banco e a ordem das séries mensais', () => {
    const jan = { ano: 2026, mes: 1, receita_bruta: 100_000 };
    const fev = { ano: 2026, mes: 2, receita_bruta: 110_000 };
    const comLixo = (m: typeof jan) => ({ ...m, id: 'x', created_at: 'y', empresa_id: 'z' });
    const a = normalizarInputs(
      { ...PARAMS, faturamentoMensal: [comLixo(jan), comLixo(fev)] },
      { ...OPCOES }
    );
    const b = normalizarInputs({ ...PARAMS, faturamentoMensal: [fev, jan] }, { ...OPCOES });
    expect(calcularHashInputs(a)).toBe(calcularHashInputs(b));
    expect(a.parametros.faturamentoMensal?.[0]).toEqual(fev);
  });

  it('rejeita parâmetros sem faturamento finito', () => {
    expect(() =>
      normalizarInputs({ ...PARAMS, faturamentoAnual: Number.NaN }, { ...OPCOES })
    ).toThrow(/inválidos/);
  });
});

describe('executar e montar a linha', () => {
  it('mede o tempo com o relógio injetado', () => {
    const marcas = [100, 142.6];
    const exec = executarSimulacaoRegimes(inputs(), () => marcas.shift() as number);
    expect(exec.tempoExecucaoMs).toBe(43);
    expect(exec.resultado.cenarios).toHaveLength(3);
  });

  it('é determinístico: mesmos inputs, mesmo resultado', () => {
    const a = executarSimulacaoRegimes(inputs());
    const b = executarSimulacaoRegimes(inputs());
    expect(a.resultado).toEqual(b.resultado);
  });

  it('preenche todas as colunas relevantes de simulacoes', () => {
    const i = inputs({}, 'lucro_real');
    const exec = executarSimulacaoRegimes(i);
    const linha = montarLinhaSimulacao(i, exec, { empresaId: 'emp-1', userId: 'user-1' });
    const rec = exec.resultado.recomendado;

    expect(linha.empresa_id).toBe('emp-1');
    expect(linha.tipo).toBe(TIPO_SIMULACAO_REGIMES);
    expect(linha.status).toBe(STATUS_SIMULACAO.concluida);
    expect(linha.periodo_inicio).toBe('2026-01-01');
    expect(linha.periodo_fim).toBe('2026-12-31');
    expect(linha.hash_inputs).toBe(calcularHashInputs(i));
    expect(linha.regime_recomendado).toBe(regimeParaEnumDb(rec.regime));
    expect(linha.versao_motor).toBe(VERSAO_MOTOR_TRIBUTARIO);
    expect(linha.executada_por).toBe('user-1');
    expect(linha.base_legal_decisao).toBe(BASE_LEGAL_REGIME[rec.regime]);
    expect(linha.motivo_recomendacao).toBe(exec.resultado.justificativa);
    expect(linha.tempo_execucao_ms).toBe(exec.tempoExecucaoMs);
    expect(linha.economia_anual_estimada).not.toBeNull();
    expect(linha.resultado_simples).toMatchObject({ regime: 'simples_nacional' });
    expect(linha.resultado_presumido).toMatchObject({ regime: 'lucro_presumido' });
    expect(linha.resultado_real).toMatchObject({ regime: 'lucro_real' });
  });

  it('grava a carga como fração dentro do CHECK do banco (0..2)', () => {
    const i = inputs();
    const exec = executarSimulacaoRegimes(i);
    const linha = montarLinhaSimulacao(i, exec, { empresaId: 'e', userId: null });
    const carga = linha.carga_tributaria_recomendada as number;
    expect(carga).toBeGreaterThanOrEqual(0);
    expect(carga).toBeLessThanOrEqual(2);
    expect(carga).toBeCloseTo(exec.resultado.recomendado.cargaEfetiva / 100, 3);
  });

  it('economia nula quando não há regime atual', () => {
    const i = inputs();
    const linha = montarLinhaSimulacao(i, executarSimulacaoRegimes(i), {
      empresaId: 'e',
      userId: null,
    });
    expect(linha.economia_anual_estimada).toBeNull();
  });
});

describe('mapeamento de regime x enum do banco', () => {
  it('é bijetivo para os três regimes do motor', () => {
    for (const r of ['simples_nacional', 'lucro_presumido', 'lucro_real'] as const) {
      expect(regimeDeEnumDb(regimeParaEnumDb(r))).toBe(r);
    }
  });

  it('MEI, ARBITRADO e nulo não mapeiam', () => {
    expect(regimeDeEnumDb('MEI')).toBeNull();
    expect(regimeDeEnumDb('ARBITRADO')).toBeNull();
    expect(regimeDeEnumDb(null)).toBeNull();
  });
});

describe('lerSimulacao / reexecução', () => {
  it('round-trip: a linha gravada é relida e reexecuta com resultado idêntico e mesmo hash', () => {
    const i = inputs({}, 'simples_nacional');
    const lida = lerSimulacao(linhaComoRow(i));
    expect(lida.inputs).not.toBeNull();
    expect(calcularHashInputs(lida.inputs as InputsSimulacao)).toBe(lida.hashInputs);

    const reexec = executarSimulacaoRegimes(lida.inputs as InputsSimulacao);
    const original = executarSimulacaoRegimes(i);
    expect(reexec.resultado).toEqual(original.resultado);
    expect(lida.regimeRecomendado).toBe(original.resultado.recomendado.regime);
    expect(Object.keys(lida.cenarios)).toHaveLength(3);
    expect(lida.alertas).toEqual(original.resultado.alertas);
  });

  it('jsonb corrompido degrada sem lançar exceção', () => {
    const row = {
      ...linhaComoRow(inputs()),
      inputs: { lixo: true },
      resultado_simples: 'x',
      resultado_presumido: { regime: 'nada' },
      resultado_real: null,
      resultado: [1],
      regime_recomendado: 'MEI',
      economia_anual_estimada: '1234.5',
    } as unknown as Tables<'simulacoes'>;
    const lida = lerSimulacao(row);
    expect(lida.inputs).toBeNull();
    expect(lida.cenarios).toEqual({});
    expect(lida.alertas).toEqual([]);
    expect(lida.regimeRecomendado).toBeNull();
    expect(lida.economiaAnual).toBe(1234.5);
  });

  it('extrairInputs exige opções e parâmetros mínimos do motor', () => {
    expect(extrairInputs(null)).toBeNull();
    expect(extrairInputs({ parametros: PARAMS })).toBeNull();
    expect(
      extrairInputs({
        parametros: { faturamentoAnual: 10 },
        opcoes: { anoReferencia: 2026, mesReferencia: 1, regimeAtual: null },
      })
    ).toBeNull();
    expect(
      extrairInputs({
        parametros: PARAMS,
        opcoes: { anoReferencia: 2026, mesReferencia: 13, regimeAtual: null },
      })
    ).toBeNull();
    expect(extrairInputs({ parametros: PARAMS, opcoes: { ...OPCOES } })).not.toBeNull();
  });
});

describe('compararSimulacoes', () => {
  it('inputs idênticos: sem diferenças e deltas zerados', () => {
    const a = lerSimulacao(linhaComoRow(inputs(), 'a'));
    const b = lerSimulacao(linhaComoRow(inputs(), 'b'));
    const cmp = compararSimulacoes(a, b);
    expect(cmp.mesmosInputs).toBe(true);
    expect(cmp.diferencasInputs).toEqual([]);
    expect(cmp.recomendado.mudou).toBe(false);
    expect(cmp.regimes.every((r) => r.deltaTotal === 0)).toBe(true);
    expect(cmp.motor.diferente).toBe(false);
  });

  it('lista os campos alterados e calcula delta = b − a', () => {
    const a = lerSimulacao(linhaComoRow(inputs(), 'a'));
    const b = lerSimulacao(linhaComoRow(inputs({ faturamentoAnual: 2_400_000 }), 'b'));
    const cmp = compararSimulacoes(a, b);
    expect(cmp.mesmosInputs).toBe(false);
    expect(cmp.diferencasInputs).toEqual([
      { campo: 'faturamentoAnual', rotulo: 'Faturamento anual', a: 1_200_000, b: 2_400_000 },
    ]);
    const real = cmp.regimes.find((r) => r.regime === 'lucro_real');
    expect(real?.deltaTotal).toBeCloseTo(
      (b.cenarios.lucro_real?.totalTributos ?? 0) - (a.cenarios.lucro_real?.totalTributos ?? 0),
      6
    );
    expect(real?.deltaTotal).toBeGreaterThan(0);
    expect(real?.deltaPct).toBeGreaterThan(0);
  });

  it('detecta mudança de regime recomendado, de regime atual e de motor', () => {
    const a = lerSimulacao(linhaComoRow(inputs(), 'a'));
    const b = {
      ...lerSimulacao(linhaComoRow(inputs({}, 'lucro_real'), 'b')),
      regimeRecomendado: 'lucro_real' as const,
      versaoMotor: '3.9.9',
    };
    const forcada = { ...a, regimeRecomendado: 'simples_nacional' as const };
    const cmp = compararSimulacoes(forcada, b);
    expect(cmp.recomendado.mudou).toBe(true);
    expect(cmp.diferencasInputs.map((d) => d.campo)).toContain('regimeAtual');
    expect(cmp.motor.diferente).toBe(true);
  });

  it('cenário ausente em um lado deixa deltas nulos sem lançar', () => {
    const a = lerSimulacao(linhaComoRow(inputs(), 'a'));
    const b = lerSimulacao(linhaComoRow(inputs(), 'b'));
    delete b.cenarios.simples_nacional;
    const simples = compararSimulacoes(a, b).regimes[0];
    expect(simples.b).toBeNull();
    expect(simples.deltaTotal).toBeNull();
    expect(simples.deltaPct).toBeNull();
    expect(simples.deltaCarga).toBeNull();
  });
});

describe('paginação', () => {
  it('intervaloPagina devolve range inclusivo base 0', () => {
    expect(intervaloPagina(1, 10)).toEqual({ from: 0, to: 9 });
    expect(intervaloPagina(3, 10)).toEqual({ from: 20, to: 29 });
    expect(intervaloPagina(0, 10)).toEqual({ from: 0, to: 9 });
    expect(intervaloPagina(Number.NaN, 5)).toEqual({ from: 0, to: 4 });
  });

  it('totalPaginas nunca é menor que 1', () => {
    expect(totalPaginas(0, 10)).toBe(1);
    expect(totalPaginas(10, 10)).toBe(1);
    expect(totalPaginas(11, 10)).toBe(2);
    expect(totalPaginas(5, 0)).toBe(1);
  });
});
