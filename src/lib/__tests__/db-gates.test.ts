import { describe, expect, it } from 'vitest';
import {
  CHAVE_HISTORICO_GATES,
  GATES,
  GATE_IDS,
  classificarSeveridade,
  compararExecucoes,
  contagemDosResultados,
  contarPorSeveridade,
  gravarHistoricoGates,
  lerHistoricoGates,
  lerTamanhoKb,
  ordenarAchados,
  recomendacaoDoAchado,
  type AchadoGate,
  type GateId,
} from '../db-gates';

function achado(
  gate: GateId,
  objeto: string,
  extra: string | null = null,
  detalhe: string | null = null
): AchadoGate {
  return { gate, objeto, detalhe, extra, motivo: null };
}

function memoria() {
  const dados = new Map<string, string>();
  return {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, v),
  };
}

describe('classificarSeveridade', () => {
  it('vazamento entre empresas em RPC/view é crítico', () => {
    expect(classificarSeveridade(achado('29', 'fn'))).toBe('critica');
    expect(classificarSeveridade(achado('30', 'v'))).toBe('critica');
  });

  it('policy (gate 25): escrita é crítica, leitura é alta', () => {
    expect(classificarSeveridade(achado('25', 't', 'DELETE · has_role'))).toBe('critica');
    expect(classificarSeveridade(achado('25', 't', 'ALL · has_role'))).toBe('critica');
    expect(classificarSeveridade(achado('25', 't', 'SELECT · has_role'))).toBe('alta');
    expect(classificarSeveridade(achado('25', 't', null))).toBe('alta');
  });

  it('search_path e PII são altos; índice de empresa e retenção são médios', () => {
    expect(classificarSeveridade(achado('27', 'f'))).toBe('alta');
    expect(classificarSeveridade(achado('32', 'v'))).toBe('alta');
    expect(classificarSeveridade(achado('31', 't'))).toBe('media');
    expect(classificarSeveridade(achado('35', 't'))).toBe('media');
  });

  it('índices: redundante é baixo; não usado só sobe com ≥ 1 MB', () => {
    expect(classificarSeveridade(achado('33', 't'))).toBe('baixa');
    expect(classificarSeveridade(achado('34', 't', '30 dias observados · 120 KB'))).toBe('baixa');
    expect(classificarSeveridade(achado('34', 't', '30 dias observados · 2048 KB'))).toBe('media');
    expect(classificarSeveridade(achado('34', 't', null))).toBe('baixa');
  });
});

describe('lerTamanhoKb', () => {
  it('extrai o tamanho ou devolve null', () => {
    expect(lerTamanhoKb('7 dias observados · 64 KB')).toBe(64);
    expect(lerTamanhoKb('sem tamanho')).toBeNull();
    expect(lerTamanhoKb(null)).toBeNull();
  });
});

describe('ordenarAchados / contarPorSeveridade', () => {
  const lista = [
    achado('33', 'b_tabela'),
    achado('34', 'z', '1 dias observados · 8 KB'),
    achado('30', 'view_x'),
    achado('25', 'a', 'SELECT · x'),
    achado('29', 'fn_b'),
    achado('29', 'fn_a'),
  ];

  it('ordena do mais grave ao menos grave, depois gate e objeto, sem mutar a entrada', () => {
    const copia = [...lista];
    const ordenada = ordenarAchados(lista);
    expect(ordenada.map((a) => `${a.gate}:${a.objeto}`)).toEqual([
      '29:fn_a',
      '29:fn_b',
      '30:view_x',
      '25:a',
      '33:b_tabela',
      '34:z',
    ]);
    expect(lista).toEqual(copia);
  });

  it('conta por severidade', () => {
    expect(contarPorSeveridade(lista)).toEqual({ critica: 3, alta: 1, media: 0, baixa: 2 });
  });
});

describe('metadados', () => {
  it('todo gate tem título, descrição e recomendação; recomendação vem do gate', () => {
    expect(GATES.map((g) => g.id)).toEqual(GATE_IDS);
    for (const g of GATES) {
      expect(g.titulo).not.toBe('');
      expect(g.descricao).not.toBe('');
      expect(g.recomendacao).not.toBe('');
    }
    expect(recomendacaoDoAchado(achado('27', 'f'))).toContain('search_path');
  });
});

describe('contagem e comparação', () => {
  it('conta por gate e marca gate com erro como null', () => {
    const c = contagemDosResultados([
      { gate: '25', achados: [achado('25', 'a')], erro: null },
      { gate: '27', achados: [], erro: 'boom' },
    ]);
    expect(c).toEqual({ '25': 1, '27': null });
  });

  it('delta = atual - anterior; null sem base ou sem medida', () => {
    const anterior = {
      executadoEm: '2026-12-01T00:00:00Z',
      contagens: { '25': 4, '27': 1, '29': null },
    };
    const delta = compararExecucoes(anterior, { '25': 2, '27': 1, '29': 3, '30': 5 });
    expect(delta['25']).toBe(-2);
    expect(delta['27']).toBe(0);
    expect(delta['29']).toBeNull();
    expect(delta['30']).toBeNull();
    expect(compararExecucoes(null, { '25': 2 })['25']).toBeNull();
  });
});

describe('histórico no navegador', () => {
  it('grava e lê a última execução', () => {
    const s = memoria();
    expect(lerHistoricoGates(s)).toBeNull();
    gravarHistoricoGates(s, { executadoEm: '2026-12-09T10:00:00Z', contagens: { '25': 2 } });
    expect(lerHistoricoGates(s)).toEqual({
      executadoEm: '2026-12-09T10:00:00Z',
      contagens: { '25': 2 },
    });
  });

  it('ignora conteúdo corrompido e storage que lança', () => {
    const s = memoria();
    s.setItem(CHAVE_HISTORICO_GATES, '{nao-json');
    expect(lerHistoricoGates(s)).toBeNull();
    s.setItem(CHAVE_HISTORICO_GATES, JSON.stringify({ executadoEm: 1 }));
    expect(lerHistoricoGates(s)).toBeNull();
    expect(() =>
      gravarHistoricoGates(
        {
          setItem: () => {
            throw new Error('quota');
          },
        },
        { executadoEm: 'x', contagens: {} }
      )
    ).not.toThrow();
  });
});
