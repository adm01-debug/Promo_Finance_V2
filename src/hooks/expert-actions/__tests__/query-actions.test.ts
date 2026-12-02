import { describe, it, expect, vi, beforeEach } from 'vitest';
import { consultarSaldos, consultarCliente, consultarFornecedor } from '../query-actions';

type Resposta = { data: unknown; error?: unknown };

/** Fila de respostas por tabela: cada `from(tabela)` consome a próxima. */
const filas = new Map<string, Resposta[]>();
const consumidas = new Map<string, number>();
const filtros: { tabela: string; metodo: string; args: unknown[] }[] = [];

function chain(tabela: string) {
  const fila = filas.get(tabela) ?? [{ data: [], error: null }];
  const i = Math.min(consumidas.get(tabela) ?? 0, fila.length - 1);
  consumidas.set(tabela, (consumidas.get(tabela) ?? 0) + 1);
  const resposta = fila[i];

  const obj: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in', 'ilike', 'gte', 'lte', 'order']) {
    obj[m] = vi.fn((...args: unknown[]) => {
      filtros.push({ tabela, metodo: m, args });
      return obj;
    });
  }
  obj.then = (r: (v: Resposta) => unknown) => Promise.resolve(resposta).then(r);
  return obj;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (t: string) => chain(t) },
}));

function responder(tabela: string, ...respostas: Resposta[]) {
  filas.set(tabela, respostas);
}

beforeEach(() => {
  filas.clear();
  consumidas.clear();
  filtros.length = 0;
});

describe('consultarSaldos', () => {
  it('soma os saldos e detalha conta por conta', async () => {
    responder('contas_bancarias', {
      data: [
        {
          banco: 'Inter',
          agencia: '0001',
          conta: '12345-6',
          saldo_atual: '1000.00',
          saldo_disponivel: '800.00',
          tipo_conta: 'corrente',
        },
        {
          banco: 'Itaú',
          agencia: '1234',
          conta: '99999-9',
          saldo_atual: '500.50',
          saldo_disponivel: '500.50',
          tipo_conta: 'poupanca',
        },
      ],
      error: null,
    });

    const r = await consultarSaldos();
    expect(r.success).toBe(true);
    expect(r.message).toContain('SALDOS BANCÁRIOS');
    expect(r.message).toMatch(/Saldo Total.*1\.500,50/);
    expect(r.message).toMatch(/Saldo Disponível.*1\.300,50/);
    expect(r.message).toContain('Inter (corrente) - Ag: 0001 / CC: 12345-6');
    expect(r.message).toContain('Itaú (poupanca)');
    expect(r.data).toHaveLength(2);
  });

  it('só considera conta ativa, ordenada por saldo', async () => {
    responder('contas_bancarias', { data: [], error: null });
    await consultarSaldos();
    expect(filtros).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ metodo: 'eq', args: ['ativo', true] }),
        expect.objectContaining({ metodo: 'order', args: ['saldo_atual', { ascending: false }] }),
      ])
    );
  });

  it('avisa quando não há conta cadastrada', async () => {
    responder('contas_bancarias', { data: [], error: null });
    expect(await consultarSaldos()).toEqual({
      success: false,
      message: 'Nenhuma conta bancária encontrada.',
    });
    filas.clear();
    consumidas.clear();
    responder('contas_bancarias', { data: null, error: null });
    expect((await consultarSaldos()).success).toBe(false);
  });

  it('propaga erro do banco', async () => {
    responder('contas_bancarias', { data: null, error: { message: 'rls' } });
    await expect(consultarSaldos()).rejects.toEqual({ message: 'rls' });
  });
});

describe('consultarCliente', () => {
  it('agrupa por cliente e separa a pagar de vencido', async () => {
    responder('contas_receber', {
      data: [
        {
          cliente_id: 'c1',
          cliente_nome: 'Acme',
          valor: '100',
          status: 'pendente',
          data_vencimento: '2026-01-10',
        },
        {
          cliente_id: 'c1',
          cliente_nome: 'Acme',
          valor: '50',
          status: 'vencido',
          data_vencimento: '2025-12-01',
        },
        {
          cliente_id: 'c1',
          cliente_nome: 'Acme',
          valor: '900',
          status: 'pago',
          data_vencimento: '2025-11-01',
        },
      ],
      error: null,
    });

    const r = await consultarCliente('acme');
    expect(r.success).toBe(true);
    expect(r.message).toContain('CLIENTES ENCONTRADOS');
    expect(r.message).toContain('**Acme**');
    // 100 (pendente) + 50 (vencido) entram; 900 (pago) não
    expect(r.message).toMatch(/150,00/);
    expect(r.message).toMatch(/50,00/);
    expect(r.message).not.toMatch(/900,00/);
  });

  it('busca por trecho do nome, com curinga nos dois lados', async () => {
    responder('contas_receber', { data: [], error: null });
    await consultarCliente('acme');
    expect(filtros).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ metodo: 'ilike', args: ['cliente_nome', '%acme%'] }),
      ])
    );
  });

  it('agrupa por nome quando o id vem nulo, e usa "Desconhecido" sem nome', async () => {
    responder('contas_receber', {
      data: [
        { cliente_id: null, cliente_nome: 'Beta', valor: '10', status: 'pendente' },
        { cliente_id: null, cliente_nome: 'Beta', valor: '20', status: 'pendente' },
        { cliente_id: null, cliente_nome: null, valor: '5', status: 'pendente' },
      ],
      error: null,
    });
    const r = await consultarCliente('x');
    expect(r.message).toContain('**Beta**');
    expect(r.message).toContain('**Desconhecido**');
    expect(r.message).toMatch(/30,00/);
  });

  it('avisa quando não encontra ninguém', async () => {
    responder('contas_receber', { data: [], error: null });
    expect(await consultarCliente('zzz')).toEqual({
      success: false,
      message: 'Nenhum cliente encontrado com "zzz".',
    });
  });

  it('tolera data nula do banco e propaga erro', async () => {
    responder('contas_receber', { data: null, error: null });
    expect((await consultarCliente('x')).success).toBe(false);

    filas.clear();
    consumidas.clear();
    responder('contas_receber', { data: null, error: { message: 'erro' } });
    await expect(consultarCliente('x')).rejects.toEqual({ message: 'erro' });
  });
});

describe('consultarFornecedor', () => {
  it('agrupa por fornecedor e separa a pagar de vencido', async () => {
    responder('contas_pagar', {
      data: [
        {
          fornecedor_id: 'f1',
          fornecedor_nome: 'Gráfica X',
          valor: '200',
          status: 'pendente',
        },
        { fornecedor_id: 'f1', fornecedor_nome: 'Gráfica X', valor: '80', status: 'vencido' },
        { fornecedor_id: 'f1', fornecedor_nome: 'Gráfica X', valor: '999', status: 'pago' },
      ],
      error: null,
    });
    const r = await consultarFornecedor('gráfica');
    expect(r.success).toBe(true);
    expect(r.message).toContain('FORNECEDORES ENCONTRADOS');
    expect(r.message).toContain('**Gráfica X**');
    expect(r.message).toMatch(/280,00/);
    expect(r.message).toMatch(/80,00/);
    expect(r.data).toBeUndefined();
  });

  it('agrupa por nome sem id e usa "Desconhecido" sem nome', async () => {
    responder('contas_pagar', {
      data: [
        { fornecedor_id: null, fornecedor_nome: 'Y', valor: '1', status: 'pendente' },
        { fornecedor_id: null, fornecedor_nome: 'Y', valor: '2', status: 'pendente' },
        { fornecedor_id: null, fornecedor_nome: null, valor: '3', status: 'pendente' },
      ],
      error: null,
    });
    const r = await consultarFornecedor('y');
    expect(r.message).toContain('**Y**');
    expect(r.message).toContain('**Desconhecido**');
  });

  it('avisa quando não encontra e propaga erro', async () => {
    responder('contas_pagar', { data: [], error: null });
    expect(await consultarFornecedor('zzz')).toEqual({
      success: false,
      message: 'Nenhum fornecedor encontrado com "zzz".',
    });

    filas.clear();
    consumidas.clear();
    responder('contas_pagar', { data: null, error: { message: 'x' } });
    await expect(consultarFornecedor('a')).rejects.toEqual({ message: 'x' });
  });
});
