import { describe, expect, it } from 'vitest';
import {
  isStatusSessao,
  montarFechamentoSessao,
  montarNovaSessao,
  normalizarTotalConciliados,
  periodoDasDatas,
  podeDesfazerConciliacao,
  resumirConciliadasDaSessao,
  rotuloStatusSessao,
  transicaoSessaoValida,
} from '../sessoes';

describe('status da sessão', () => {
  it('reconhece só o vocabulário válido', () => {
    expect(isStatusSessao('aberta')).toBe(true);
    expect(isStatusSessao('finalizada')).toBe(true);
    expect(isStatusSessao('cancelada')).toBe(true);
    expect(isStatusSessao('em_andamento')).toBe(false);
    expect(isStatusSessao(null)).toBe(false);
  });

  it('rotula em PT-BR e preserva status desconhecido', () => {
    expect(rotuloStatusSessao('aberta')).toBe('Aberta');
    expect(rotuloStatusSessao('finalizada')).toBe('Finalizada');
    expect(rotuloStatusSessao('xpto')).toBe('xpto');
    expect(rotuloStatusSessao(null)).toBe('Sem status');
  });

  it('só permite fechar sessão aberta', () => {
    expect(transicaoSessaoValida('aberta', 'finalizada')).toBe(true);
    expect(transicaoSessaoValida('aberta', 'cancelada')).toBe(true);
    expect(transicaoSessaoValida('finalizada', 'cancelada')).toBe(false);
    expect(transicaoSessaoValida('cancelada', 'finalizada')).toBe(false);
    expect(transicaoSessaoValida('inexistente', 'finalizada')).toBe(false);
  });
});

describe('periodoDasDatas', () => {
  it('devolve menor e maior data, aceitando Date e string', () => {
    const r = periodoDasDatas([
      new Date(2026, 6, 10),
      '2026-07-03',
      new Date(2026, 6, 28),
      '2026-07-15T12:00:00Z',
    ]);
    expect(r).toEqual({ inicio: '2026-07-03', fim: '2026-07-28' });
  });

  it('ignora datas inválidas e vazio vira período nulo', () => {
    expect(periodoDasDatas([new Date('x'), 'abc', null, undefined])).toEqual({
      inicio: null,
      fim: null,
    });
    expect(periodoDasDatas([])).toEqual({ inicio: null, fim: null });
  });

  it('uma data só gera início = fim', () => {
    expect(periodoDasDatas(['2026-07-03'])).toEqual({ inicio: '2026-07-03', fim: '2026-07-03' });
  });
});

describe('montarNovaSessao', () => {
  it('abre sessão aberta, total zero e período do extrato', () => {
    expect(
      montarNovaSessao({
        empresaId: 'emp-1',
        contaBancariaId: 'cb-1',
        datas: [new Date(2026, 5, 28), new Date(2026, 6, 3)],
      })
    ).toEqual({
      empresa_id: 'emp-1',
      conta_bancaria_id: 'cb-1',
      periodo_inicio: '2026-06-28',
      periodo_fim: '2026-07-03',
      status: 'aberta',
      total_conciliados: 0,
    });
  });
});

describe('fechamento', () => {
  it('finaliza com o total persistido', () => {
    expect(montarFechamentoSessao({ totalConciliados: 7 })).toEqual({
      status: 'finalizada',
      total_conciliados: 7,
    });
  });

  it('cancela quando o lote falhou', () => {
    expect(montarFechamentoSessao({ totalConciliados: 2, falhou: true })).toEqual({
      status: 'cancelada',
      total_conciliados: 2,
    });
  });

  it('normaliza totais inválidos', () => {
    expect(normalizarTotalConciliados(-3)).toBe(0);
    expect(normalizarTotalConciliados(Number.NaN)).toBe(0);
    expect(normalizarTotalConciliados(null)).toBe(0);
    expect(normalizarTotalConciliados(4.9)).toBe(4);
  });
});

describe('conciliações da sessão', () => {
  it('só desfaz transação conciliada', () => {
    expect(podeDesfazerConciliacao({ conciliada: true })).toBe(true);
    expect(podeDesfazerConciliacao({ conciliada: false })).toBe(false);
    expect(podeDesfazerConciliacao({ conciliada: null })).toBe(false);
  });

  it('resume quantidade, valor, ajustes e parciais apenas das conciliadas', () => {
    const r = resumirConciliadasDaSessao([
      { conciliada: true, valor: -100, compensacao_valor: 0.5 },
      { conciliada: true, valor: 250, compensacao_valor: 0, conciliacao_parcial: true },
      { conciliada: false, valor: 999 },
      { conciliada: true, valor: -50, compensacao_valor: null },
    ]);
    expect(r).toEqual({ quantidade: 3, valorTotal: 400, comAjuste: 1, parciais: 1 });
  });
});
