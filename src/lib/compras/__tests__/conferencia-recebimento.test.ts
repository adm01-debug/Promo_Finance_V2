import { describe, expect, it } from 'vitest';
import {
  conferirRecebimento,
  TOLERANCIAS_CONFERENCIA,
  type NotaFiscalConferencia,
  type PedidoConferencia,
  type RecebimentoConferencia,
} from '../conferencia-recebimento';

// Pedido-base: 1000 un × R$ 10,00 = R$ 10.000,00, entrega prevista 2026-12-01.
const pedido: PedidoConferencia = {
  quantidade: 1000,
  valorUnitario: 10,
  dataPrevista: '2026-12-01',
};
const recebimento: RecebimentoConferencia = { quantidade: 1000, dataRecebimento: '2026-12-01' };
const nota: NotaFiscalConferencia = { valorUnitario: 10, valorTotal: 10000 };

function conferir(
  extra: {
    pedido?: Partial<PedidoConferencia>;
    recebimento?: Partial<RecebimentoConferencia>;
    nota?: Partial<NotaFiscalConferencia>;
    reprovados?: number;
  } = {}
) {
  return conferirRecebimento({
    pedido: { ...pedido, ...extra.pedido },
    recebimento: { ...recebimento, ...extra.recebimento },
    nota: { ...nota, ...extra.nota },
    reprovados: extra.reprovados,
  });
}

describe('conferirRecebimento — DD-136', () => {
  it('constantes da decisão do dono', () => {
    expect(TOLERANCIAS_CONFERENCIA).toEqual({
      quantidadePercentual: 3,
      valorUnitarioCentavos: 50,
      valorTotalCentavos: 5000,
      atrasoDias: 2,
    });
  });

  it('tudo igual: aprovado e paga o total da nota', () => {
    const r = conferir();
    expect(r.resultado).toBe('aprovado');
    expect(r.valorAPagar).toBe(10000);
    expect(r.motivos).toEqual([]);
  });

  describe('quantidade ±3%', () => {
    it('3% a menos passa e paga a nota (não é falta)', () => {
      const r = conferir({ recebimento: { quantidade: 970 }, nota: { valorTotal: 10000 } });
      expect(r.resultado).toBe('aprovado');
      expect(r.faltaQuantidade).toBe(0);
      expect(r.valorAPagar).toBe(10000);
    });

    it('3% a mais passa (não é sobra)', () => {
      const r = conferir({ recebimento: { quantidade: 1030 } });
      expect(r.resultado).toBe('aprovado');
      expect(r.sobraQuantidade).toBe(0);
    });

    it('3,01% a menos é falta e paga só o recebido', () => {
      // pedido 10000 un: 3,01% = 301 un a menos.
      const r = conferir({
        pedido: { quantidade: 10000, valorUnitario: 1 },
        recebimento: { quantidade: 9699 },
        nota: { valorUnitario: 1, valorTotal: 10000 },
      });
      expect(r.resultado).toBe('falta');
      expect(r.faltaQuantidade).toBe(301);
      expect(r.valorAPagar).toBe(9699);
    });

    it('3,00% exato em 10000 un passa; 3,01% não', () => {
      const base = {
        pedido: { quantidade: 10000, valorUnitario: 1 },
        nota: { valorUnitario: 1, valorTotal: 10000 },
      };
      expect(conferir({ ...base, recebimento: { quantidade: 9700 } }).resultado).toBe('aprovado');
      expect(conferir({ ...base, recebimento: { quantidade: 9699 } }).resultado).toBe('falta');
      expect(conferir({ ...base, recebimento: { quantidade: 10300 } }).resultado).toBe('aprovado');
      expect(conferir({ ...base, recebimento: { quantidade: 10301 } }).resultado).toBe('sobra');
    });

    it('falta com nota faturando só o recebido: paga o recebido, sem revisão', () => {
      const r = conferir({ recebimento: { quantidade: 900 }, nota: { valorTotal: 9000 } });
      expect(r.resultado).toBe('falta');
      expect(r.faltaQuantidade).toBe(100);
      expect(r.valorAPagar).toBe(9000);
    });

    it('falta com nota faturando o pedido inteiro: paga só o recebido', () => {
      const r = conferir({ recebimento: { quantidade: 900 } });
      expect(r.resultado).toBe('falta');
      expect(r.valorAPagar).toBe(9000);
    });

    it('sobra além da tolerância: cliente decide ou devolve; paga só o pedido', () => {
      const r = conferir({ recebimento: { quantidade: 1100 } });
      expect(r.resultado).toBe('sobra');
      expect(r.sobraQuantidade).toBe(100);
      expect(r.valorAPagar).toBe(10000);
      expect(r.motivos.join(' ')).toMatch(/cliente decide ou devolve/);
    });

    it('sobra faturada na nota além de R$ 50: bloqueia (nota acima do pedido)', () => {
      const r = conferir({ recebimento: { quantidade: 1100 }, nota: { valorTotal: 11000 } });
      expect(r.resultado).toBe('bloqueado');
      expect(r.valorAPagar).toBe(0);
    });
  });

  describe('valor unitário ±R$ 0,50', () => {
    it('nota R$ 0,50 acima do unitário passa', () => {
      const r = conferir({ nota: { valorUnitario: 10.5, valorTotal: 10000 } });
      expect(r.resultado).toBe('aprovado');
    });

    it('nota R$ 0,51 acima do unitário bloqueia', () => {
      const r = conferir({ nota: { valorUnitario: 10.51, valorTotal: 10000 } });
      expect(r.resultado).toBe('bloqueado');
      expect(r.valorAPagar).toBe(0);
    });

    it('nota R$ 0,50 abaixo do unitário passa', () => {
      expect(conferir({ nota: { valorUnitario: 9.5, valorTotal: 10000 } }).resultado).toBe(
        'aprovado'
      );
    });

    it('nota R$ 0,51 abaixo do unitário vai para revisão', () => {
      const r = conferir({ nota: { valorUnitario: 9.49, valorTotal: 10000 } });
      expect(r.resultado).toBe('revisao');
      expect(r.valorAPagar).toBe(0);
    });
  });

  describe('valor total ±R$ 50,00', () => {
    // Quantidade 1 × R$ 1.000,00 para isolar o total do unitário.
    const base = {
      pedido: { quantidade: 1, valorUnitario: 1000 },
      recebimento: { quantidade: 1 },
    };

    it('nota R$ 50,00 acima do total passa', () => {
      const r = conferir({ ...base, nota: { valorUnitario: 1000, valorTotal: 1050 } });
      expect(r.resultado).toBe('aprovado');
    });

    it('nota R$ 50,01 acima do total bloqueia', () => {
      const r = conferir({ ...base, nota: { valorUnitario: 1000, valorTotal: 1050.01 } });
      expect(r.resultado).toBe('bloqueado');
      expect(r.valorAPagar).toBe(0);
    });

    it('nota R$ 50,00 abaixo do total passa', () => {
      expect(conferir({ ...base, nota: { valorUnitario: 1000, valorTotal: 950 } }).resultado).toBe(
        'aprovado'
      );
    });

    it('nota R$ 50,01 abaixo do total vai para revisão', () => {
      const r = conferir({ ...base, nota: { valorUnitario: 1000, valorTotal: 949.99 } });
      expect(r.resultado).toBe('revisao');
      expect(r.valorAPagar).toBe(0);
    });

    it('usa o total do pedido quando informado', () => {
      const r = conferir({ pedido: { valorTotal: 9990 }, nota: { valorTotal: 10000 } });
      expect(r.resultado).toBe('aprovado');
    });
  });

  describe('atraso', () => {
    it('no prazo ou adiantado: sem atraso', () => {
      expect(conferir().atrasoDias).toBe(0);
      expect(conferir({ recebimento: { dataRecebimento: '2026-11-28' } }).atrasoDias).toBe(0);
    });

    it('2 dias: só registra e não bloqueia', () => {
      const r = conferir({ recebimento: { dataRecebimento: '2026-12-03' } });
      expect(r.resultado).toBe('aprovado');
      expect(r.atrasoDias).toBe(2);
      expect(r.valorAPagar).toBe(10000);
      expect(r.motivos.join(' ')).toMatch(/só registrado/);
    });

    it('3 dias: fora da tolerância, vai para revisão', () => {
      const r = conferir({ recebimento: { dataRecebimento: '2026-12-04' } });
      expect(r.resultado).toBe('revisao');
      expect(r.atrasoDias).toBe(3);
      expect(r.valorAPagar).toBe(0);
    });

    it('vira de mês/ano sem erro de data', () => {
      const r = conferir({
        pedido: { dataPrevista: '2026-12-31' },
        recebimento: { dataRecebimento: '2027-01-02' },
      });
      expect(r.atrasoDias).toBe(2);
      expect(r.resultado).toBe('aprovado');
    });

    it('sem datas: não calcula atraso', () => {
      const r = conferir({
        pedido: { dataPrevista: null },
        recebimento: { dataRecebimento: undefined },
      });
      expect(r.atrasoDias).toBe(0);
      expect(r.resultado).toBe('aprovado');
    });

    it('data em formato inválido vai para revisão', () => {
      expect(conferir({ recebimento: { dataRecebimento: '03/12/2026' } }).resultado).toBe(
        'revisao'
      );
    });
  });

  describe('reprovados na triagem', () => {
    it('não são pagos: viram crédito com o fornecedor e reposição', () => {
      const r = conferir({ reprovados: 100 });
      expect(r.resultado).toBe('aprovado');
      expect(r.valorAPagar).toBe(9000);
      expect(r.creditoFornecedor).toBe(1000);
      expect(r.reposicaoQuantidade).toBe(100);
    });

    it('reprovados com falta: paga recebido menos reprovados', () => {
      const r = conferir({
        recebimento: { quantidade: 900 },
        nota: { valorTotal: 9000 },
        reprovados: 50,
      });
      expect(r.resultado).toBe('falta');
      expect(r.valorAPagar).toBe(8500);
      expect(r.creditoFornecedor).toBe(500);
    });

    it('reprovados com sobra: paga no máximo o pedido menos reprovados', () => {
      const r = conferir({ recebimento: { quantidade: 1100 }, reprovados: 10 });
      expect(r.resultado).toBe('sobra');
      expect(r.valorAPagar).toBe(9900);
    });

    it('reprovados maiores que o recebido: dado inválido, revisão', () => {
      const r = conferir({ recebimento: { quantidade: 10 }, reprovados: 11 });
      expect(r.resultado).toBe('revisao');
      expect(r.valorAPagar).toBe(0);
    });

    it('nota bloqueada mantém crédito e reposição dos reprovados', () => {
      const r = conferir({ nota: { valorUnitario: 11, valorTotal: 11000 }, reprovados: 5 });
      expect(r.resultado).toBe('bloqueado');
      expect(r.valorAPagar).toBe(0);
      expect(r.reposicaoQuantidade).toBe(5);
    });
  });

  describe('precedência e dado inválido', () => {
    it('bloqueio vence revisão', () => {
      const r = conferir({
        nota: { valorUnitario: 11, valorTotal: 11000 },
        recebimento: { dataRecebimento: '2026-12-10' },
      });
      expect(r.resultado).toBe('bloqueado');
      expect(r.motivos.length).toBeGreaterThanOrEqual(2);
    });

    it('revisão vence falta/sobra: não paga nada automático', () => {
      const r = conferir({ recebimento: { quantidade: 900, dataRecebimento: '2026-12-10' } });
      expect(r.resultado).toBe('revisao');
      expect(r.valorAPagar).toBe(0);
    });

    it('valores negativos, NaN e quantidade fracionada nunca pagam', () => {
      expect(conferir({ nota: { valorTotal: -1 } }).resultado).toBe('revisao');
      expect(conferir({ nota: { valorTotal: Number.NaN } }).resultado).toBe('revisao');
      expect(conferir({ recebimento: { quantidade: 10.5 } }).resultado).toBe('revisao');
      expect(conferir({ pedido: { quantidade: 0 } }).resultado).toBe('revisao');
    });

    it('não paga acima do total da nota mesmo com unitário na tolerância', () => {
      const r = conferir({ nota: { valorUnitario: 10.5, valorTotal: 10000 }, reprovados: 1 });
      expect(r.valorAPagar).toBeLessThanOrEqual(10000);
    });
  });
});
