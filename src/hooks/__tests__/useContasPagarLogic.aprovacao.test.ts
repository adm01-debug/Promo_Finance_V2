import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ContaPagarType } from '../useContasPagarLogic.types';
import {
  ordenarContasPagar,
  calcularStatusAprovacao,
  separarBaixaEmMassa,
  montarAprovacaoStatusMap,
  agruparHistoricoAprovacao,
  type AprovacaoStatusMap,
} from '../useContasPagarLogic.calculos';

/** Congela o relógio em 15/03/2026 para os cálculos de "hoje". */
const HOJE = new Date(2026, 2, 15, 10, 30);
const dia = (n: number) => {
  const d = new Date(2026, 2, 15);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(HOJE);
});

afterEach(() => {
  vi.useRealTimers();
});

const semAprovacao: AprovacaoStatusMap = new Map();
const tudoPrecisa = () => true;
const nadaPrecisa = () => false;

function conta(over: Partial<ContaPagarType> & { id: string }): ContaPagarType {
  return {
    valor: 100,
    data_vencimento: dia(5),
    status: 'pendente',
    fornecedor_nome: 'Fornecedor',
    ...over,
  } as unknown as ContaPagarType;
}

describe('ordenarContasPagar', () => {
  const contas = [
    conta({ id: 'a', valor: 300, data_vencimento: '2026-03-20', fornecedor_nome: 'Zeta' }),
    conta({ id: 'b', valor: 100, data_vencimento: '2026-03-10', fornecedor_nome: 'Alfa' }),
    conta({ id: 'c', valor: 200, data_vencimento: '2026-03-15', fornecedor_nome: null }),
  ];

  it('não altera o array recebido', () => {
    const copia = [...contas];
    ordenarContasPagar(contas, 'valor', semAprovacao, nadaPrecisa);
    expect(contas).toEqual(copia);
  });

  it('ordena por vencimento, crescente e decrescente', () => {
    expect(
      ordenarContasPagar(contas, 'vencimento', semAprovacao, nadaPrecisa).map((c) => c.id)
    ).toEqual(['b', 'c', 'a']);
    expect(
      ordenarContasPagar(contas, 'vencimento_desc', semAprovacao, nadaPrecisa).map((c) => c.id)
    ).toEqual(['a', 'c', 'b']);
  });

  it('ordena por valor, do maior e do menor', () => {
    expect(ordenarContasPagar(contas, 'valor', semAprovacao, nadaPrecisa).map((c) => c.id)).toEqual(
      ['a', 'c', 'b']
    );
    expect(
      ordenarContasPagar(contas, 'valor_asc', semAprovacao, nadaPrecisa).map((c) => c.id)
    ).toEqual(['b', 'c', 'a']);
  });

  it('ordena por fornecedor tratando nome nulo como vazio', () => {
    expect(
      ordenarContasPagar(contas, 'fornecedor', semAprovacao, nadaPrecisa).map((c) => c.id)
    ).toEqual(['c', 'b', 'a']);
  });

  it('ordenação desconhecida cai no vencimento', () => {
    expect(
      ordenarContasPagar(contas, 'coisa-nova', semAprovacao, nadaPrecisa).map((c) => c.id)
    ).toEqual(['b', 'c', 'a']);
  });

  it('prioridade_aprovacao põe os pendentes na frente, por urgência', () => {
    const lista = [
      conta({ id: 'aprovada', valor: 999, data_vencimento: dia(1), aprovado_por: 'u1' }),
      conta({ id: 'urgente', valor: 999, data_vencimento: dia(2) }),
      conta({ id: 'folgada', valor: 999, data_vencimento: dia(20) }),
    ];
    const r = ordenarContasPagar(lista, 'prioridade_aprovacao', semAprovacao, tudoPrecisa);
    expect(r.map((c) => c.id)).toEqual(['urgente', 'folgada', 'aprovada']);
  });

  it('empate de prioridade desempata pelo vencimento', () => {
    const lista = [
      conta({ id: 'b', valor: 999, data_vencimento: dia(5) }),
      conta({ id: 'a', valor: 999, data_vencimento: dia(3) }),
    ];
    const r = ordenarContasPagar(lista, 'prioridade_aprovacao', new Map(), nadaPrecisa);
    expect(r.map((c) => c.id)).toEqual(['a', 'b']);
  });
});

describe('calcularStatusAprovacao', () => {
  it('sem solicitação, vale o aprovado_por legado', () => {
    expect(
      calcularStatusAprovacao({ id: 'a', valor: 100, aprovado_por: 'u1' }, new Map(), tudoPrecisa)
    ).toEqual({
      precisaAprovacao: true,
      estaAprovado: true,
      temSolicitacaoPendente: false,
      foiRejeitado: false,
      aguardandoSolicitacao: false,
    });
  });

  it('solicitação pendente ou rejeitada revoga a aprovação antiga', () => {
    const pendente = calcularStatusAprovacao(
      { id: 'a', valor: 100, aprovado_por: 'u1' },
      new Map([['a', 'pendente']]),
      tudoPrecisa
    );
    expect(pendente.estaAprovado).toBe(false);
    expect(pendente.temSolicitacaoPendente).toBe(true);

    const rejeitado = calcularStatusAprovacao(
      { id: 'a', valor: 100, aprovado_por: 'u1' },
      new Map([['a', 'rejeitado']]),
      tudoPrecisa
    );
    expect(rejeitado.estaAprovado).toBe(false);
    expect(rejeitado.foiRejeitado).toBe(true);
  });

  it('aguardandoSolicitacao só quando precisa, não está aprovado e a conta está em aberto', () => {
    expect(
      calcularStatusAprovacao({ id: 'a', valor: 100 }, new Map(), tudoPrecisa).aguardandoSolicitacao
    ).toBe(true);
    expect(
      calcularStatusAprovacao({ id: 'a', valor: 100 }, new Map(), nadaPrecisa).aguardandoSolicitacao
    ).toBe(false);
    for (const status of ['pago', 'cancelado']) {
      expect(
        calcularStatusAprovacao({ id: 'a', valor: 100, status }, new Map(), tudoPrecisa)
          .aguardandoSolicitacao
      ).toBe(false);
    }
  });
});

describe('separarBaixaEmMassa', () => {
  it('separa elegíveis, barradas por alçada e barradas por status', () => {
    const r = separarBaixaEmMassa(
      [
        { id: 'ok', valor: 10, status: 'pendente' },
        { id: 'ok2', valor: 10, status: 'vencido', aprovado_por: 'u1' },
        { id: 'ok3', valor: 10, status: 'parcial' },
        { id: 'sem-aprovacao', valor: 10_000, status: 'pendente' },
        { id: 'ja-paga', valor: 10, status: 'pago' },
        { id: 'cancelada', valor: 10, status: 'cancelado' },
        { id: 'sem-status', valor: 10, status: null },
      ],
      new Map(),
      ({ valor }) => valor >= 1000
    );
    expect(r.elegiveis).toEqual(['ok', 'ok2', 'ok3']);
    expect(r.puladasAprovacao).toEqual(['sem-aprovacao']);
    expect(r.puladasStatus).toEqual(['ja-paga', 'cancelada', 'sem-status']);
  });

  it('título acima da alçada já aprovado passa', () => {
    const r = separarBaixaEmMassa(
      [{ id: 'a', valor: 10_000, status: 'pendente' }],
      new Map([['a', 'aprovado']]),
      tudoPrecisa
    );
    expect(r.elegiveis).toEqual(['a']);
    expect(r.puladasAprovacao).toEqual([]);
  });

  it('seleção vazia devolve três listas vazias', () => {
    expect(separarBaixaEmMassa([], new Map(), tudoPrecisa)).toEqual({
      elegiveis: [],
      puladasAprovacao: [],
      puladasStatus: [],
    });
  });
});

describe('montarAprovacaoStatusMap', () => {
  it('a primeira ocorrência de cada conta (a mais recente) é a que vale', () => {
    const mapa = montarAprovacaoStatusMap([
      { conta_pagar_id: 'a', status: 'aprovado' },
      { conta_pagar_id: 'a', status: 'rejeitado' },
      { conta_pagar_id: 'b', status: 'pendente' },
    ]);
    expect(mapa.get('a')).toBe('aprovado');
    expect(mapa.get('b')).toBe('pendente');
  });

  it('mantém pendente, rejeitado e aprovado e descarta qualquer outro status', () => {
    const mapa = montarAprovacaoStatusMap([
      { conta_pagar_id: 'a', status: 'pendente' },
      { conta_pagar_id: 'b', status: 'rejeitado' },
      { conta_pagar_id: 'c', status: 'aprovado' },
      { conta_pagar_id: 'd', status: 'cancelado' },
      { conta_pagar_id: 'e', status: null },
    ]);
    expect([...mapa.keys()].sort()).toEqual(['a', 'b', 'c']);
  });

  it('lista vazia devolve mapa vazio', () => {
    expect(montarAprovacaoStatusMap([]).size).toBe(0);
  });
});

describe('agruparHistoricoAprovacao', () => {
  it('agrupa por conta preservando a ordem recebida', () => {
    const mapa = agruparHistoricoAprovacao([
      { conta_pagar_id: 'a', seq: 1 },
      { conta_pagar_id: 'b', seq: 2 },
      { conta_pagar_id: 'a', seq: 3 },
    ]);
    expect(mapa.get('a')!.map((s) => s.seq)).toEqual([1, 3]);
    expect(mapa.get('b')!.map((s) => s.seq)).toEqual([2]);
  });

  it('descarta solicitação sem conta vinculada', () => {
    const mapa = agruparHistoricoAprovacao([
      { conta_pagar_id: null, seq: 1 },
      { conta_pagar_id: 'a', seq: 2 },
    ]);
    expect([...mapa.keys()]).toEqual(['a']);
  });

  it('lista vazia devolve mapa vazio', () => {
    expect(agruparHistoricoAprovacao([]).size).toBe(0);
  });
});

describe('RB-011 — fila urgente × diária', () => {
  const comFila = (id: string, ordem_fila: number | undefined, venc: number) =>
    conta({
      id,
      data_vencimento: dia(venc),
      ...(ordem_fila === undefined ? {} : { ordem_fila }),
    } as never);

  it('ordenação por vencimento (padrão) põe urgente, depois diária, depois o resto', () => {
    const lista = [
      comFila('comum-cedo', 2, 1),
      comFila('diaria', 1, 20),
      comFila('urgente-tarde', 0, 30),
      comFila('sem-campo', undefined, 2),
    ];
    const r = ordenarContasPagar(lista, 'vencimento', semAprovacao, nadaPrecisa);
    expect(r.map((c) => c.id)).toEqual(['urgente-tarde', 'diaria', 'comum-cedo', 'sem-campo']);
  });

  it('sem o campo da view (antes da migration) a ordem é só por vencimento', () => {
    const lista = [comFila('b', undefined, 9), comFila('a', undefined, 1)];
    const r = ordenarContasPagar(lista, 'vencimento', semAprovacao, nadaPrecisa);
    expect(r.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('ordenação explícita por valor não é reordenada pela fila', () => {
    const lista = [
      conta({ id: 'caro', valor: 900, ordem_fila: 2 } as never),
      conta({ id: 'urgente-barato', valor: 10, ordem_fila: 0 } as never),
    ];
    const r = ordenarContasPagar(lista, 'valor', semAprovacao, nadaPrecisa);
    expect(r.map((c) => c.id)).toEqual(['caro', 'urgente-barato']);
  });
});
