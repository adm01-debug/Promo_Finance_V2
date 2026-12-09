/**
 * DD-136 — conferência do pedido inteiro: item a item, com precedência e somas.
 */
import { describe, it, expect } from 'vitest';
import { conferirPedido } from '../conferencia-pedido';

const item = (id: string, quantidade: number, valorUnitario: number) => ({
  id,
  quantidade,
  valorUnitario,
  valorTotal: quantidade * valorUnitario,
});

const conforme = (quantidade: number, valorUnitario: number) => ({
  quantidadeRecebida: quantidade,
  valorUnitarioNota: valorUnitario,
  valorTotalNota: quantidade * valorUnitario,
});

describe('conferirPedido', () => {
  it('todos os itens dentro da tolerância: aprovado e paga a nota inteira', () => {
    const r = conferirPedido({
      itens: [item('a', 10, 20), item('b', 5, 10)],
      conferenciaPorItem: { a: conforme(10, 20), b: conforme(5, 10) },
    });
    expect(r.resultado).toBe('aprovado');
    expect(r.valorAPagar).toBe(250);
    expect(r.motivos).toEqual([]);
  });

  it('um item em falta paga só o recebido e o pedido fica em falta', () => {
    const r = conferirPedido({
      itens: [item('a', 10, 20)],
      conferenciaPorItem: { a: conforme(5, 20) },
    });
    expect(r.resultado).toBe('falta');
    expect(r.faltaQuantidade).toBe(5);
    expect(r.valorAPagar).toBe(100);
  });

  it('a precedência do pedido é bloqueado > revisao > falta/sobra > aprovado', () => {
    const revisao = conferirPedido({
      itens: [item('a', 10, 20), item('b', 10, 20)],
      conferenciaPorItem: { a: conforme(5, 20), b: { ...conforme(10, 19), valorTotalNota: 190 } },
    });
    expect(revisao.resultado).toBe('revisao');

    const bloqueado = conferirPedido({
      itens: [item('a', 10, 20), item('b', 10, 20)],
      conferenciaPorItem: { a: conforme(5, 20), b: conforme(10, 30) },
    });
    expect(bloqueado.resultado).toBe('bloqueado');
    expect(bloqueado.valorAPagar).toBe(0);
  });

  it('soma crédito e reposição dos reprovados e não os paga', () => {
    const r = conferirPedido({
      itens: [item('a', 10, 20)],
      conferenciaPorItem: { a: { ...conforme(10, 20), reprovados: 2 } },
    });
    expect(r.resultado).toBe('aprovado');
    expect(r.creditoFornecedor).toBe(40);
    expect(r.reposicaoQuantidade).toBe(2);
    expect(r.valorAPagar).toBe(160);
  });

  it('item sem conferência informada não é aprovado por omissão', () => {
    const r = conferirPedido({
      itens: [item('a', 10, 20), item('b', 4, 5)],
      conferenciaPorItem: { a: conforme(10, 20) },
    });
    expect(r.resultado).toBe('revisao');
    expect(r.itens[1]?.motivos[0]).toContain('não conferido');
  });

  it('o atraso do pedido é o maior atraso entre os itens', () => {
    const r = conferirPedido({
      itens: [item('a', 10, 20), item('b', 4, 5)],
      conferenciaPorItem: { a: conforme(10, 20), b: conforme(4, 5) },
      dataPrevista: '2026-12-01',
      dataRecebimento: '2026-12-05',
    });
    expect(r.atrasoDias).toBe(4);
    expect(r.resultado).toBe('revisao');
  });
});
