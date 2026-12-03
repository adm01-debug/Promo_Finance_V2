import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AdvancedFilters } from '@/components/ui/advanced-filters';
import type { ContaPagarType } from '../useContasPagarLogic.types';
import {
  calcularKpisContasPagar,
  filtrarContasPagar,
  type AprovacaoStatusMap,
  type ContaKpi,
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

function kpi(over: Partial<ContaKpi> = {}): ContaKpi {
  return { id: 'c1', valor: 100, data_vencimento: dia(5), status: 'pendente', ...over };
}

function conta(over: Partial<ContaPagarType> & { id: string }): ContaPagarType {
  return {
    valor: 100,
    data_vencimento: dia(5),
    status: 'pendente',
    fornecedor_nome: 'Fornecedor',
    ...over,
  } as unknown as ContaPagarType;
}

const filtrosVazios = {} as AdvancedFilters;

describe('calcularKpisContasPagar — totais', () => {
  it('totalPagar ignora pago e cancelado e desconta o já pago', () => {
    const r = calcularKpisContasPagar(
      [
        kpi({ id: 'a', valor: 100, status: 'pendente' }),
        kpi({ id: 'b', valor: 200, status: 'vencido', valor_pago: 50 }),
        kpi({ id: 'c', valor: 300, status: 'pago', valor_pago: 300 }),
        kpi({ id: 'd', valor: 400, status: 'cancelado' }),
        kpi({ id: 'e', valor: 500, status: 'parcial', valor_pago: null }),
      ],
      semAprovacao,
      nadaPrecisa
    );
    expect(r.totalPagar).toBe(100 + 150 + 500);
  });

  it('totalVencido só soma os vencidos, também descontando o pago parcial', () => {
    const r = calcularKpisContasPagar(
      [
        kpi({ id: 'a', valor: 100, status: 'vencido', valor_pago: 30 }),
        kpi({ id: 'b', valor: 200, status: 'vencido' }),
        kpi({ id: 'c', valor: 900, status: 'pendente' }),
      ],
      semAprovacao,
      nadaPrecisa
    );
    expect(r.totalVencido).toBe(70 + 200);
  });

  it('totalPagoMes soma só pagamentos do mês corrente', () => {
    const r = calcularKpisContasPagar(
      [
        kpi({ id: 'a', status: 'pago', data_pagamento: '2026-03-02', valor_pago: 100 }),
        kpi({ id: 'b', status: 'pago', data_pagamento: '2026-03-28', valor_pago: 50 }),
        kpi({ id: 'c', status: 'pago', data_pagamento: '2026-02-20', valor_pago: 999 }),
        kpi({ id: 'd', status: 'pago', data_pagamento: '2025-03-10', valor_pago: 777 }),
        kpi({ id: 'e', status: 'pago', data_pagamento: null, valor_pago: 5 }),
        kpi({ id: 'f', status: 'pendente', data_pagamento: '2026-03-05', valor_pago: 7 }),
      ],
      semAprovacao,
      nadaPrecisa
    );
    expect(r.totalPagoMes).toBe(150);
  });

  it('totalPagoMesAnterior usa a janela do mês anterior e devolve zero real quando nada foi pago', () => {
    const comPagamento = calcularKpisContasPagar(
      [
        kpi({ id: 'a', status: 'pago', data_pagamento: '2026-02-10', valor_pago: 80 }),
        kpi({ id: 'b', status: 'pago', data_pagamento: '2026-03-10', valor_pago: 500 }),
      ],
      semAprovacao,
      nadaPrecisa
    );
    expect(comPagamento.totalPagoMesAnterior).toBe(80);

    const semPagamento = calcularKpisContasPagar(
      [kpi({ id: 'b', status: 'pago', data_pagamento: '2026-03-10', valor_pago: 500 })],
      semAprovacao,
      nadaPrecisa
    );
    expect(semPagamento.totalPagoMesAnterior).toBe(0);
  });

  it('venceHoje conta só pendente com vencimento na data de hoje', () => {
    const r = calcularKpisContasPagar(
      [
        kpi({ id: 'a', data_vencimento: dia(0), status: 'pendente' }),
        kpi({ id: 'b', data_vencimento: dia(0), status: 'vencido' }),
        kpi({ id: 'c', data_vencimento: dia(1), status: 'pendente' }),
      ],
      semAprovacao,
      nadaPrecisa
    );
    expect(r.venceHoje).toBe(1);
  });

  it('lista vazia devolve tudo zerado', () => {
    expect(calcularKpisContasPagar([], semAprovacao, tudoPrecisa)).toEqual({
      totalPagar: 0,
      totalVencido: 0,
      totalPagoMes: 0,
      totalPagoMesAnterior: 0,
      venceHoje: 0,
      countPendentesAprovacao: 0,
      countAprovacoesUrgentes: 0,
      valorAprovacoesUrgentes: 0,
    });
  });
});

describe('calcularKpisContasPagar — alçada', () => {
  it('conta como pendente quem precisa de aprovação, não foi aprovado e não tem solicitação', () => {
    const r = calcularKpisContasPagar([kpi({ id: 'a', valor: 10_000 })], semAprovacao, tudoPrecisa);
    expect(r.countPendentesAprovacao).toBe(1);
  });

  it('não conta quem já tem aprovado_por', () => {
    const r = calcularKpisContasPagar(
      [kpi({ id: 'a', aprovado_por: 'user-1' })],
      semAprovacao,
      tudoPrecisa
    );
    expect(r.countPendentesAprovacao).toBe(0);
  });

  it('conta como pendente quando a solicitação mais recente está pendente, mesmo com aprovado_por', () => {
    const mapa: AprovacaoStatusMap = new Map([['a', 'pendente']]);
    const r = calcularKpisContasPagar(
      [kpi({ id: 'a', aprovado_por: 'user-1' })],
      mapa,
      nadaPrecisa
    );
    expect(r.countPendentesAprovacao).toBe(1);
  });

  it('não conta quando a solicitação foi aprovada ou rejeitada', () => {
    for (const status of ['aprovado', 'rejeitado']) {
      const r = calcularKpisContasPagar([kpi({ id: 'a' })], new Map([['a', status]]), tudoPrecisa);
      expect(r.countPendentesAprovacao).toBe(0);
    }
  });

  it('pago e cancelado nunca entram na fila de aprovação', () => {
    const r = calcularKpisContasPagar(
      [kpi({ id: 'a', status: 'pago' }), kpi({ id: 'b', status: 'cancelado' })],
      semAprovacao,
      tudoPrecisa
    );
    expect(r.countPendentesAprovacao).toBe(0);
  });

  it('urgente é o que vence em até 3 dias, inclusive atrasado', () => {
    const r = calcularKpisContasPagar(
      [
        kpi({ id: 'a', valor: 100, data_vencimento: dia(-5) }),
        kpi({ id: 'b', valor: 200, data_vencimento: dia(3) }),
        kpi({ id: 'c', valor: 400, data_vencimento: dia(4) }),
      ],
      semAprovacao,
      tudoPrecisa
    );
    expect(r.countPendentesAprovacao).toBe(3);
    expect(r.countAprovacoesUrgentes).toBe(2);
    expect(r.valorAprovacoesUrgentes).toBe(300);
  });
});

describe('filtrarContasPagar — filtro de aprovação', () => {
  const contas = [
    conta({ id: 'a', valor: 10_000 }),
    conta({ id: 'b', valor: 10_000, aprovado_por: 'u1' }),
    conta({ id: 'c', valor: 10_000, status: 'pago' }),
  ];

  it('sem filtro de aprovação devolve tudo', () => {
    expect(
      filtrarContasPagar(contas, 'todos', filtrosVazios, semAprovacao, tudoPrecisa)
    ).toHaveLength(3);
  });

  it('pendente_aprovacao devolve só quem está aguardando', () => {
    const r = filtrarContasPagar(
      contas,
      'pendente_aprovacao',
      filtrosVazios,
      semAprovacao,
      tudoPrecisa
    );
    expect(r.map((c) => c.id)).toEqual(['a']);
  });

  it('pendente_aprovacao inclui quem tem solicitação pendente mesmo já aprovado antes', () => {
    const r = filtrarContasPagar(
      contas,
      'pendente_aprovacao',
      filtrosVazios,
      new Map([['b', 'pendente']]),
      nadaPrecisa
    );
    expect(r.map((c) => c.id)).toEqual(['b']);
  });

  it('aprovado usa a solicitação mais recente e, sem ela, o aprovado_por legado', () => {
    const r = filtrarContasPagar(
      contas,
      'aprovado',
      filtrosVazios,
      new Map([['a', 'aprovado']]),
      tudoPrecisa
    );
    expect(r.map((c) => c.id)).toEqual(['a', 'b']);

    // solicitação rejeitada revoga o aprovado_por antigo
    const revogado = filtrarContasPagar(
      contas,
      'aprovado',
      filtrosVazios,
      new Map([['b', 'rejeitado']]),
      tudoPrecisa
    );
    expect(revogado.map((c) => c.id)).toEqual([]);
  });

  it('rejeitado devolve só os marcados como rejeitados', () => {
    const r = filtrarContasPagar(
      contas,
      'rejeitado',
      filtrosVazios,
      new Map([['c', 'rejeitado']]),
      tudoPrecisa
    );
    expect(r.map((c) => c.id)).toEqual(['c']);
  });
});

describe('filtrarContasPagar — filtros avançados', () => {
  const contas = [
    conta({
      id: 'a',
      valor: 100,
      data_vencimento: '2026-03-10',
      tipo_cobranca: 'boleto',
      empresa_id: 'e1',
      conta_bancaria_id: 'b1',
    }),
    conta({
      id: 'b',
      valor: 500,
      data_vencimento: '2026-03-20',
      tipo_cobranca: 'pix',
      empresa_id: 'e2',
      conta_bancaria_id: 'b2',
    }),
  ];

  it('recorta pelo intervalo de vencimento', () => {
    const r = filtrarContasPagar(
      contas,
      'todos',
      { dataVencimentoInicio: new Date(2026, 2, 15) } as AdvancedFilters,
      semAprovacao,
      nadaPrecisa
    );
    expect(r.map((c) => c.id)).toEqual(['b']);

    const r2 = filtrarContasPagar(
      contas,
      'todos',
      { dataVencimentoFim: new Date(2026, 2, 15) } as AdvancedFilters,
      semAprovacao,
      nadaPrecisa
    );
    expect(r2.map((c) => c.id)).toEqual(['a']);

    const r3 = filtrarContasPagar(
      contas,
      'todos',
      {
        dataVencimentoInicio: new Date(2026, 2, 1),
        dataVencimentoFim: new Date(2026, 2, 31),
      } as AdvancedFilters,
      semAprovacao,
      nadaPrecisa
    );
    expect(r3).toHaveLength(2);
  });

  it('recorta pela faixa de valor, inclusive nos extremos', () => {
    expect(
      filtrarContasPagar(
        contas,
        'todos',
        { valorMinimo: 100, valorMaximo: 100 } as AdvancedFilters,
        semAprovacao,
        nadaPrecisa
      ).map((c) => c.id)
    ).toEqual(['a']);
    expect(
      filtrarContasPagar(
        contas,
        'todos',
        { valorMinimo: 0 } as AdvancedFilters,
        semAprovacao,
        nadaPrecisa
      )
    ).toHaveLength(2);
  });

  it('filtra por tipo de cobrança, empresa e conta bancária', () => {
    expect(
      filtrarContasPagar(
        contas,
        'todos',
        { tipoCobranca: 'pix' } as AdvancedFilters,
        semAprovacao,
        nadaPrecisa
      ).map((c) => c.id)
    ).toEqual(['b']);
    expect(
      filtrarContasPagar(
        contas,
        'todos',
        { empresaId: 'e1' } as AdvancedFilters,
        semAprovacao,
        nadaPrecisa
      ).map((c) => c.id)
    ).toEqual(['a']);
    expect(
      filtrarContasPagar(
        contas,
        'todos',
        { contaBancariaId: 'b2' } as AdvancedFilters,
        semAprovacao,
        nadaPrecisa
      ).map((c) => c.id)
    ).toEqual(['b']);
  });

  it('"all" em empresa e conta bancária não filtra nada', () => {
    expect(
      filtrarContasPagar(
        contas,
        'todos',
        { empresaId: 'all', contaBancariaId: 'all' } as AdvancedFilters,
        semAprovacao,
        nadaPrecisa
      )
    ).toHaveLength(2);
  });

  it('combina filtro de aprovação com filtro avançado', () => {
    const r = filtrarContasPagar(
      contas,
      'pendente_aprovacao',
      { valorMinimo: 200 } as AdvancedFilters,
      semAprovacao,
      tudoPrecisa
    );
    expect(r.map((c) => c.id)).toEqual(['b']);
  });
});
