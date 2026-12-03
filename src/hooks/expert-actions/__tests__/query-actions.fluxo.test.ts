import { describe, it, expect, vi, beforeEach } from 'vitest';
import { analisarFluxo, consultarVencimentos } from '../query-actions';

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

describe('analisarFluxo', () => {
  const hojeISO = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString().slice(0, 10);
  };
  const emDias = (n: number) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  };

  it('projeta saldo e distribui receitas e despesas por semana', async () => {
    responder('contas_pagar', {
      data: [
        { data_vencimento: emDias(1), valor: '100' },
        { data_vencimento: emDias(10), valor: '300' },
      ],
    });
    responder('contas_receber', {
      data: [
        { data_vencimento: emDias(2), valor: '1000' },
        { data_vencimento: emDias(12), valor: '500' },
      ],
    });
    responder('contas_bancarias', { data: [{ saldo_atual: '2000' }] });

    const r = await analisarFluxo('14');
    expect(r.success).toBe(true);
    const d = r.data as {
      saldoAtual: number;
      totalReceitas: number;
      totalDespesas: number;
      saldoProjetado: number;
      semanas: { semana: number; receitas: number; despesas: number }[];
    };
    expect(d.saldoAtual).toBe(2000);
    expect(d.totalReceitas).toBe(1500);
    expect(d.totalDespesas).toBe(400);
    expect(d.saldoProjetado).toBe(3100);
    expect(d.semanas).toHaveLength(2);
    expect(d.semanas[0]).toEqual({ semana: 1, receitas: 1000, despesas: 100 });
    expect(d.semanas[1]).toEqual({ semana: 2, receitas: 500, despesas: 300 });
    expect(r.message).toContain('ANÁLISE DE FLUXO DE CAIXA (14 dias)');
    expect(r.message).toContain('✅ Semana 1');
  });

  it('usa 30 dias quando o período não é número', async () => {
    const r = await analisarFluxo('qualquer');
    expect(r.message).toContain('(30 dias)');
    const d = r.data as { semanas: unknown[] };
    expect(d.semanas).toHaveLength(5);
  });

  it('alerta quando o saldo projetado fica negativo e marca a semana no vermelho', async () => {
    responder('contas_pagar', { data: [{ data_vencimento: emDias(1), valor: '5000' }] });
    responder('contas_receber', { data: [] });
    responder('contas_bancarias', { data: [{ saldo_atual: '100' }] });

    const r = await analisarFluxo('7');
    expect(r.message).toContain('ALERTA');
    expect(r.message).toContain('Saldo negativo projetado');
    expect(r.message).toContain('⚠️ Semana 1');
  });

  it('trata data nula de todas as consultas como zero', async () => {
    responder('contas_pagar', { data: null });
    responder('contas_receber', { data: null });
    responder('contas_bancarias', { data: null });
    const r = await analisarFluxo('7');
    expect(r.data).toMatchObject({
      saldoAtual: 0,
      totalReceitas: 0,
      totalDespesas: 0,
      saldoProjetado: 0,
    });
  });

  it('filtra por empresa quando o id é informado, e não filtra quando não é', async () => {
    await analisarFluxo('7', 'emp-1');
    const porEmpresa = filtros.filter(
      (f) => f.metodo === 'eq' && (f.args as string[])[0] === 'empresa_id'
    );
    expect(porEmpresa.map((f) => f.tabela).sort()).toEqual([
      'contas_bancarias',
      'contas_pagar',
      'contas_receber',
    ]);
    expect(porEmpresa.every((f) => (f.args as string[])[1] === 'emp-1')).toBe(true);

    filtros.length = 0;
    filas.clear();
    consumidas.clear();
    await analisarFluxo('7');
    expect(
      filtros.filter((f) => f.metodo === 'eq' && (f.args as string[])[0] === 'empresa_id')
    ).toHaveLength(0);
  });

  it('recorta a janela a partir da meia-noite de hoje', async () => {
    await analisarFluxo('7');
    const gte = filtros.filter((f) => f.metodo === 'gte');
    expect(gte.every((f) => (f.args as string[])[1] === hojeISO())).toBe(true);
    const lte = filtros.filter((f) => f.metodo === 'lte');
    expect(lte.every((f) => (f.args as string[])[1] === emDias(7))).toBe(true);
  });

  it('só olha títulos pendentes e contas ativas', async () => {
    await analisarFluxo('7');
    expect(filtros).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tabela: 'contas_pagar', args: ['status', 'pendente'] }),
        expect.objectContaining({ tabela: 'contas_receber', args: ['status', ['pendente']] }),
        expect.objectContaining({ tabela: 'contas_bancarias', args: ['ativo', true] }),
      ])
    );
  });
});

describe('consultarVencimentos', () => {
  it('lista os dois lados com total e títulos', async () => {
    responder('contas_pagar', {
      data: [
        {
          fornecedor_nome: 'Gráfica',
          descricao: 'NF 1',
          valor: '100',
          data_vencimento: '2026-01-05',
        },
        {
          fornecedor_nome: 'Correios',
          descricao: 'NF 2',
          valor: '50',
          data_vencimento: '2026-01-06',
        },
      ],
      error: null,
    });
    responder('contas_receber', {
      data: [
        { cliente_nome: 'Acme', descricao: 'Pedido', valor: '900', data_vencimento: '2026-01-07' },
      ],
      error: null,
    });

    const r = await consultarVencimentos('7');
    expect(r.success).toBe(true);
    expect(r.message).toContain('VENCIMENTOS NOS PRÓXIMOS 7 DIAS');
    expect(r.message).toMatch(/Contas a Pagar:\*\* 2 títulos - R\$\s150,00/);
    expect(r.message).toContain('2026-01-05: Gráfica');
    expect(r.message).toMatch(/Contas a Receber:\*\* 1 títulos - R\$\s900,00/);
    expect(r.message).toContain('2026-01-07: Acme');
    expect(r.data).toMatchObject({ pagar: expect.any(Array), receber: expect.any(Array) });
  });

  it('mostra só os 5 primeiros e resume o resto', async () => {
    const muitos = Array.from({ length: 8 }, (_, i) => ({
      fornecedor_nome: `F${i}`,
      descricao: 'x',
      valor: '10',
      data_vencimento: '2026-01-05',
    }));
    responder('contas_pagar', { data: muitos, error: null });
    responder('contas_receber', { data: [], error: null });

    const r = await consultarVencimentos('7');
    expect(r.message).toContain('F0');
    expect(r.message).toContain('F4');
    expect(r.message).not.toContain('F5');
    expect(r.message).toContain('... e mais 3 títulos');
  });

  it('usa 7 dias quando o período não é número', async () => {
    responder('contas_pagar', { data: [], error: null });
    responder('contas_receber', { data: [], error: null });
    const r = await consultarVencimentos('mês');
    expect(r.message).toContain('PRÓXIMOS 7 DIAS');
  });

  it('mensagem de vazio para cada lado', async () => {
    responder('contas_pagar', { data: [], error: null });
    responder('contas_receber', { data: null, error: null });
    const r = await consultarVencimentos('7');
    expect(r.message).toContain('**Contas a Pagar:** Nenhum vencimento no período ✅');
    expect(r.message).toContain('**Contas a Receber:** Nenhum vencimento no período');
  });

  it('propaga erro de qualquer um dos dois lados', async () => {
    responder('contas_pagar', { data: null, error: { message: 'pagar' } });
    responder('contas_receber', { data: [], error: null });
    await expect(consultarVencimentos('7')).rejects.toEqual({ message: 'pagar' });

    filas.clear();
    consumidas.clear();
    responder('contas_pagar', { data: [], error: null });
    responder('contas_receber', { data: null, error: { message: 'receber' } });
    await expect(consultarVencimentos('7')).rejects.toEqual({ message: 'receber' });
  });

  it('ordena por vencimento e filtra por status pendente', async () => {
    responder('contas_pagar', { data: [], error: null });
    responder('contas_receber', { data: [], error: null });
    await consultarVencimentos('7');
    expect(filtros.filter((f) => f.metodo === 'order')).toHaveLength(2);
    expect(filtros).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tabela: 'contas_pagar', args: ['status', 'pendente'] }),
        expect.objectContaining({ tabela: 'contas_receber', args: ['status', ['pendente']] }),
      ])
    );
  });
});
