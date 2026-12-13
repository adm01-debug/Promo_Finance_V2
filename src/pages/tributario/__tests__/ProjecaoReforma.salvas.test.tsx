/**
 * Testes: salvar / listar / abrir / excluir / comparar projeções salvas
 * na página ProjecaoReforma (tabela projecoes_reforma).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Resp = { data: unknown; error: { message: string } | null };

const { mockUseAuth, db, toastMock } = vi.hoisted(() => ({
  mockUseAuth: vi.fn(),
  db: {
    select: null as unknown,
    insert: null as unknown,
    del: null as unknown,
    calls: [] as Array<{ op: string; args: unknown[] }>,
  },
  toastMock: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: mockUseAuth }));
vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('recharts', () => {
  const Nulo = () => null;
  return {
    ResponsiveContainer: Nulo,
    LineChart: Nulo,
    Line: Nulo,
    XAxis: Nulo,
    YAxis: Nulo,
    Tooltip: Nulo,
    Legend: Nulo,
    CartesianGrid: Nulo,
    AreaChart: Nulo,
    Area: Nulo,
  };
});
vi.mock('@/integrations/supabase/client', () => {
  const builder = (op: 'select' | 'insert' | 'delete', args: unknown[]) => {
    db.calls.push({ op, args });
    const b: Record<string, unknown> = {};
    const chain =
      (nome: string) =>
      (...a: unknown[]) => {
        db.calls.push({ op: nome, args: a });
        return b;
      };
    for (const m of ['eq', 'in', 'order', 'select']) b[m] = chain(m);
    b.then = (res: (v: Resp) => unknown, rej: (e: unknown) => unknown) => {
      const r = op === 'select' ? db.select : op === 'insert' ? db.insert : db.del;
      return Promise.resolve(typeof r === 'function' ? (r as () => Resp)() : (r as Resp)).then(
        res,
        rej
      );
    };
    return b;
  };
  return {
    supabase: {
      from: () => ({
        select: (...a: unknown[]) => builder('select', a),
        insert: (...a: unknown[]) => builder('insert', a),
        delete: (...a: unknown[]) => builder('delete', a),
      }),
    },
  };
});

import ProjecaoReforma from '../ProjecaoReforma';
import type { ParametrosProjecao } from '@/lib/tributario/projecao-reforma';
import { montarLinhasProjecao } from '@/lib/tributario/projecao-reforma-salva';

const parametrosSalvos: ParametrosProjecao = {
  faturamentoAnual: 500_000,
  percentualServicos: 30,
  percentualComercio: 70,
  pisCofinsAtual: 3.65,
  icmsAtual: 12,
  issAtual: 2,
  setor: 'saude',
};

function linhasBanco(lote: string, rotulo: string, criada: string, p = parametrosSalvos) {
  return montarLinhasProjecao('emp-1', rotulo, p, lote).map((l, i) => ({
    ...l,
    id: `${lote}-${i}`,
    created_at: criada,
    updated_at: criada,
    regime_atual: null,
    tem_split_payment: false,
    ipi: 0,
    imposto_seletivo: 0,
  }));
}

function renderPagina() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ProjecaoReforma />
    </QueryClientProvider>
  );
}

const ok = (data: unknown): Resp => ({ data, error: null });

describe('ProjecaoReforma — projeções salvas', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({ currentEmpresaId: 'emp-1' });
    db.calls.length = 0;
    db.select = ok([]);
    db.insert = ok([]);
    db.del = ok([]);
    toastMock.success.mockReset();
    toastMock.error.mockReset();
  });

  it('mostra estado vazio e consulta só a empresa ativa', async () => {
    renderPagina();
    expect(await screen.findByText(/Nenhuma projeção salva/)).toBeInTheDocument();
    expect(db.calls).toContainEqual({ op: 'eq', args: ['empresa_id', 'emp-1'] });
  });

  it('mostra erro de carregamento', async () => {
    db.select = { data: null, error: { message: 'boom' } };
    renderPagina();
    expect(
      await screen.findByText(/Não foi possível carregar as projeções salvas/)
    ).toBeInTheDocument();
  });

  it('sem empresa não consulta e pede seleção', () => {
    mockUseAuth.mockReturnValue({ currentEmpresaId: null });
    renderPagina();
    // Frase inteira: a página monta dois cards e os dois começam com
    // "Selecione uma empresa" (ProjecaoReformaPersistencia.tsx:54 pede para
    // salvar, ProjecoesSalvasCard.tsx:59 para ver). O alvo aqui é o segundo.
    expect(screen.getByText(/Selecione uma empresa para ver as projeções/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Salvar projeção/ })).toBeDisabled();
    expect(db.calls).toHaveLength(0);
  });

  it('valida o nome e grava 8 linhas com o cálculo atual', async () => {
    const user = userEvent.setup();
    db.insert = ok(Array.from({ length: 8 }, (_, i) => ({ id: `n${i}` })));
    renderPagina();
    await screen.findByText(/Nenhuma projeção salva/);

    await user.click(screen.getByRole('button', { name: /Salvar projeção/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Informe um nome para a projeção.')).toBeInTheDocument();
    expect(db.calls.some((c) => c.op === 'insert')).toBe(false);

    await user.type(screen.getByLabelText('Nome da projeção'), 'Cenário base');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('Projeção salva.'));
    const ins = db.calls.find((c) => c.op === 'insert');
    const linhas = ins?.args[0] as Array<Record<string, unknown>>;
    expect(linhas).toHaveLength(8);
    expect(linhas[0]).toMatchObject({ empresa_id: 'emp-1', ano: 2026 });
    expect(linhas[0].detalhes).toMatchObject({
      rotulo: 'Cenário base',
      parametros: { faturamentoAnual: 1_200_000, setor: 'geral' },
    });
  });

  it('trata gravação parcial/negada como erro', async () => {
    const user = userEvent.setup();
    db.insert = ok([]);
    renderPagina();
    await screen.findByText(/Nenhuma projeção salva/);
    await user.click(screen.getByRole('button', { name: /Salvar projeção/ }));
    await user.type(screen.getByLabelText('Nome da projeção'), 'X');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith(expect.stringContaining('não foi gravada'))
    );
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it('não deixa salvar com faturamento zero', async () => {
    const user = userEvent.setup();
    renderPagina();
    await screen.findByText(/Nenhuma projeção salva/);
    const fat = screen.getByDisplayValue('1200000');
    await user.clear(fat);
    await user.type(fat, '0');
    await user.click(screen.getByRole('button', { name: /Salvar projeção/ }));
    expect(toastMock.error).toHaveBeenCalledWith('Informe um faturamento maior que zero.');
    expect(screen.queryByLabelText('Nome da projeção')).not.toBeInTheDocument();
  });

  it('lista e "Abrir" recarrega os parâmetros no formulário', async () => {
    const user = userEvent.setup();
    db.select = ok(linhasBanco('a', 'Saúde 500k', '2026-02-01T10:00:00Z'));
    renderPagina();
    expect(await screen.findByText('Saúde 500k')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Abrir/ }));
    expect(screen.getByDisplayValue('500000')).toBeInTheDocument();
    expect(screen.getByDisplayValue('3.65')).toBeInTheDocument();
    expect(screen.getByDisplayValue('12')).toBeInTheDocument();
    expect(toastMock.success).toHaveBeenCalledWith(expect.stringContaining('Saúde 500k'));
  });

  it('exclui só após confirmar, enviando os ids do lote, e invalida a lista', async () => {
    const user = userEvent.setup();
    db.select = ok(linhasBanco('a', 'Saúde 500k', '2026-02-01T10:00:00Z'));
    db.del = ok(Array.from({ length: 8 }, (_, i) => ({ id: `a-${i}` })));
    renderPagina();
    await screen.findByText('Saúde 500k');
    const selectsAntes = db.calls.filter((c) => c.op === 'select' && c.args[0] === '*').length;

    await user.click(screen.getByRole('button', { name: 'Excluir Saúde 500k' }));
    expect(db.calls.some((c) => c.op === 'delete')).toBe(false);
    const dialogo = await screen.findByRole('dialog');
    await user.click(within(dialogo).getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(toastMock.success).toHaveBeenCalledWith('Projeção excluída.'));
    const inCall = db.calls.find((c) => c.op === 'in');
    expect((inCall?.args[1] as string[]).sort()).toEqual(
      Array.from({ length: 8 }, (_, i) => `a-${i}`).sort()
    );
    await waitFor(() =>
      expect(db.calls.filter((c) => c.op === 'select' && c.args[0] === '*').length).toBeGreaterThan(
        selectsAntes
      )
    );
  });

  it('exclusão barrada pela RLS (0 linhas) vira erro, não sucesso', async () => {
    const user = userEvent.setup();
    db.select = ok(linhasBanco('a', 'Saúde 500k', '2026-02-01T10:00:00Z'));
    db.del = ok([]);
    renderPagina();
    await screen.findByText('Saúde 500k');
    await user.click(screen.getByRole('button', { name: 'Excluir Saúde 500k' }));
    const dialogo = await screen.findByRole('dialog');
    await user.click(within(dialogo).getByRole('button', { name: 'Excluir' }));
    await waitFor(() =>
      expect(toastMock.error).toHaveBeenCalledWith(expect.stringContaining('Nada foi excluído'))
    );
    expect(toastMock.success).not.toHaveBeenCalledWith('Projeção excluída.');
  });

  it('compara duas projeções lado a lado', async () => {
    const user = userEvent.setup();
    db.select = ok([
      ...linhasBanco('a', 'Cenário A', '2026-02-01T10:00:00Z'),
      ...linhasBanco('b', 'Cenário B', '2026-01-01T10:00:00Z', {
        ...parametrosSalvos,
        setor: 'geral',
      }),
    ]);
    renderPagina();
    await screen.findByText('Cenário A');
    expect(screen.queryByTestId('comparativo-projecoes')).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('Comparar Cenário A'));
    expect(screen.queryByTestId('comparativo-projecoes')).not.toBeInTheDocument();
    await user.click(screen.getByLabelText('Comparar Cenário B'));
    const comp = await screen.findByTestId('comparativo-projecoes');
    expect(within(comp).getByText(/Cenário A \(A\) × Cenário B \(B\)/)).toBeInTheDocument();
    expect(within(comp).getAllByRole('row')).toHaveLength(9); // cabeçalho + 8 anos
    // Setor geral (B) tem carga maior que saúde (A) em 2033: diferença positiva.
    expect(within(comp).getAllByText(/^\+\d+\.\d+ p\.p\.$/).length).toBeGreaterThan(0);
  });
});
