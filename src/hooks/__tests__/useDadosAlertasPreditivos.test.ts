import { describe, it, expect } from 'vitest';
import { montarDadosAlertasPreditivos } from '@/hooks/useDadosAlertasPreditivos';

const hoje = new Date(2026, 11, 13); // 2026-12-13, fuso local como no app

describe('montarDadosAlertasPreditivos', () => {
  it('leva o saldo das contas para a análise', () => {
    const dados = montarDadosAlertasPreditivos({
      hoje,
      saldoContas: 4321.5,
      receber: [],
      pagar: [],
    });
    expect(dados.saldoAtual).toBe(4321.5);
    expect(dados.receitasPrevistas).toEqual([]);
    expect(dados.despesasPrevistas).toEqual([]);
  });

  it('só prevê títulos com vencimento dentro da janela, dos dois lados', () => {
    const dados = montarDadosAlertasPreditivos({
      hoje,
      saldoContas: 0,
      janelaDias: 30,
      receber: [
        { entidade: 'Hoje', valor: 10, dataVencimento: '2026-12-13' },
        { entidade: 'Limite', valor: 20, dataVencimento: '2027-01-12' },
        { entidade: 'Fora da janela', valor: 30, dataVencimento: '2027-01-13' },
      ],
      pagar: [
        { entidade: 'Vencido', valor: 40, dataVencimento: '2026-12-01' },
        { entidade: 'Futuro', valor: 50, dataVencimento: '2026-12-20' },
      ],
    });
    expect(dados.receitasPrevistas.map((t) => t.entidade)).toEqual(['Hoje', 'Limite']);
    expect(dados.despesasPrevistas.map((t) => t.entidade)).toEqual(['Futuro']);
    expect(dados.receitasPrevistas[0].dataVencimento).toBeInstanceOf(Date);
  });

  it('converte atraso em dias por cliente, inclusive vencidos há mais de uma janela', () => {
    const dados = montarDadosAlertasPreditivos({
      hoje,
      saldoContas: 0,
      receber: [
        { entidade: 'Atrasado 5d', clienteId: 'cli-1', valor: 100, dataVencimento: '2026-12-08' },
        { entidade: 'Atrasado 400d', clienteId: 'cli-2', valor: 200, dataVencimento: '2025-11-08' },
        { entidade: 'Em dia', clienteId: 'cli-3', valor: 300, dataVencimento: '2026-12-20' },
      ],
      pagar: [],
    });
    expect(dados.historicoInadimplencia).toEqual([
      { clienteId: 'cli-1', diasAtraso: 5 },
      { clienteId: 'cli-2', diasAtraso: 400 },
    ]);
  });

  it('cai no nome da entidade quando o título legado não tem cliente_id', () => {
    const dados = montarDadosAlertasPreditivos({
      hoje,
      saldoContas: 0,
      receber: [{ entidade: 'Cliente sem id', valor: 1, dataVencimento: '2026-12-01' }],
      pagar: [],
    });
    expect(dados.historicoInadimplencia).toEqual([{ clienteId: 'Cliente sem id', diasAtraso: 12 }]);
  });

  it('ignora título sem data de vencimento em vez de tratá-lo como hoje', () => {
    const dados = montarDadosAlertasPreditivos({
      hoje,
      saldoContas: 0,
      receber: [{ entidade: 'Sem data', valor: 1, dataVencimento: null }],
      pagar: [{ entidade: 'Sem data', valor: 1, dataVencimento: null }],
    });
    expect(dados.receitasPrevistas).toEqual([]);
    expect(dados.despesasPrevistas).toEqual([]);
    expect(dados.historicoInadimplencia).toEqual([]);
  });
});
