import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Resultado = { data: unknown; error: { message: string } | null };
interface Chamada {
  table: string;
  op: 'select' | 'insert' | 'update' | 'delete';
  payload?: unknown;
  filtros: Array<[string, unknown]>;
}

const h = vi.hoisted(() => ({
  chamadas: [] as Array<{
    table: string;
    op: 'select' | 'insert' | 'update' | 'delete';
    payload?: unknown;
    filtros: Array<[string, unknown]>;
  }>,
  respostas: {} as Record<string, { data: unknown; error: { message: string } | null }>,
  auth: { hasRole: (_: string[]): boolean => true, isRoleLoading: false },
}));

vi.mock('@/integrations/supabase/client', () => {
  const novo = (table: string) => {
    const c: Chamada = { table, op: 'select', filtros: [] };
    h.chamadas.push(c);
    const b = {
      select: () => b,
      order: () => b,
      eq: (col: string, v: unknown) => {
        c.filtros.push([col, v]);
        return b;
      },
      insert: (p: unknown) => {
        c.op = 'insert';
        c.payload = p;
        return b;
      },
      update: (p: unknown) => {
        c.op = 'update';
        c.payload = p;
        return b;
      },
      delete: () => {
        c.op = 'delete';
        return b;
      },
      maybeSingle: () => Promise.resolve(h.respostas[`${table}:select`]),
      then: (ok: (r: Resultado) => unknown, ko?: (e: unknown) => unknown) =>
        Promise.resolve(h.respostas[`${table}:${c.op}`]).then(ok, ko),
    };
    return b;
  };
  return { supabase: { from: novo } };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => h.auth }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from 'sonner';
import { RegimeTributarioSection } from '../RegimeTributarioSection';

const EMP = 'emp-1';
const linhas = [
  {
    id: 'r2',
    empresa_id: EMP,
    regime_nome: 'Lucro Presumido',
    reducao_cbs: 60,
    reducao_ibs: 30.5,
    data_inicio: '2027-01-01',
    ativo: true,
    created_at: null,
  },
  {
    id: 'r1',
    empresa_id: EMP,
    regime_nome: 'Simples Nacional',
    reducao_cbs: null,
    reducao_ibs: null,
    data_inicio: '2024-03-10',
    ativo: false,
    created_at: null,
  },
];

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <RegimeTributarioSection empresaId={EMP} />
    </QueryClientProvider>
  );
}
const escritas = () => h.chamadas.filter((c) => c.op !== 'select');

beforeEach(() => {
  h.chamadas.length = 0;
  h.auth = { hasRole: () => true, isRoleLoading: false };
  h.respostas = {
    'regimes_tributarios:select': { data: linhas, error: null },
    'empresas:select': { data: { regime_tributario: 'simples_nacional' }, error: null },
  };
  vi.clearAllMocks();
  // Radix Select em jsdom
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

describe('RegimeTributarioSection', () => {
  it('lista o histórico filtrado pela empresa e mostra o regime atual do cadastro', async () => {
    montar();
    expect(await screen.findByText('Lucro Presumido')).toBeInTheDocument();
    expect(screen.getByText('01/01/2027')).toBeInTheDocument();
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(screen.getByText('30,5%')).toBeInTheDocument();
    expect(screen.getByText('Inativo')).toBeInTheDocument();
    const sel = h.chamadas.find((c) => c.table === 'regimes_tributarios');
    expect(sel?.filtros).toContainEqual(['empresa_id', EMP]);
    await waitFor(() =>
      expect(screen.getByText('Simples Nacional', { selector: 'strong' })).toBeInTheDocument()
    );
  });

  it('mostra estado vazio', async () => {
    h.respostas['regimes_tributarios:select'] = { data: [], error: null };
    montar();
    expect(await screen.findByText(/Nenhum regime tributário cadastrado/)).toBeInTheDocument();
  });

  it('mostra erro de carga com botão de nova tentativa', async () => {
    h.respostas['regimes_tributarios:select'] = { data: null, error: { message: 'falhou' } };
    montar();
    expect(
      await screen.findByText(/Erro ao carregar regimes tributários: falhou/)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });

  it('esconde ações de escrita para papel sem permissão', async () => {
    h.auth = { hasRole: () => false, isRoleLoading: false };
    montar();
    await screen.findByText('Lucro Presumido');
    expect(screen.queryByRole('button', { name: 'Novo regime' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar regime/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Excluir regime/ })).not.toBeInTheDocument();
  });

  it('cria regime só depois de validar e confirmar o efeito sobre o cadastro da empresa', async () => {
    const user = userEvent.setup();
    h.respostas['regimes_tributarios:insert'] = { data: [{ id: 'novo' }], error: null };
    montar();
    await screen.findByText('Lucro Presumido');
    await user.click(screen.getByRole('button', { name: 'Novo regime' }));

    // validação: submit vazio não grava nem confirma
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('Selecione o regime tributário.')).toBeInTheDocument();
    expect(escritas()).toHaveLength(0);

    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'Lucro Real' }));
    await user.type(screen.getByLabelText('Redução CBS (%)'), '12,5');
    await user.type(screen.getByLabelText('Redução IBS (%)'), '150');
    await user.type(screen.getByLabelText('Início da vigência'), '2027-01-01');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText(/entre 0 e 100/)).toBeInTheDocument();
    expect(escritas()).toHaveLength(0);

    await user.clear(screen.getByLabelText('Redução IBS (%)'));
    await user.type(screen.getByLabelText('Redução IBS (%)'), '5');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(
      await screen.findByText(/passará de "Simples Nacional" para "Lucro Real"/)
    ).toBeInTheDocument();
    expect(escritas()).toHaveLength(0); // nada gravado antes de confirmar

    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(escritas()).toHaveLength(1));
    expect(escritas()[0]).toMatchObject({
      table: 'regimes_tributarios',
      op: 'insert',
      payload: {
        empresa_id: EMP,
        regime_nome: 'Lucro Real',
        reducao_cbs: 12.5,
        reducao_ibs: 5,
        data_inicio: '2027-01-01',
        ativo: true,
      },
    });
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });

  it('voltar na confirmação reabre o formulário com os dados digitados', async () => {
    const user = userEvent.setup();
    montar();
    await screen.findByText('Lucro Presumido');
    await user.click(screen.getByRole('button', { name: 'Editar regime Lucro Presumido' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await screen.findByText(/passará de "Simples Nacional" para "Lucro Presumido"/);
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(await screen.findByLabelText('Redução CBS (%)')).toHaveValue('60');
    expect(escritas()).toHaveLength(0);
  });

  it('edita enviando UPDATE filtrado por id e empresa', async () => {
    const user = userEvent.setup();
    h.respostas['regimes_tributarios:update'] = { data: [{ id: 'r2' }], error: null };
    montar();
    await screen.findByText('Lucro Presumido');
    await user.click(screen.getByRole('button', { name: 'Editar regime Lucro Presumido' }));
    const cbs = screen.getByLabelText('Redução CBS (%)');
    await user.clear(cbs);
    await user.type(cbs, '70');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(await screen.findByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(escritas()).toHaveLength(1));
    expect(escritas()[0]).toMatchObject({
      op: 'update',
      payload: { regime_nome: 'Lucro Presumido', reducao_cbs: 70, reducao_ibs: 30.5 },
    });
    expect(escritas()[0].filtros).toEqual([
      ['id', 'r2'],
      ['empresa_id', EMP],
    ]);
  });

  it('registro inativo avisa que não altera o cadastro da empresa', async () => {
    const user = userEvent.setup();
    montar();
    await screen.findByText('Lucro Presumido');
    await user.click(screen.getByRole('button', { name: 'Editar regime Simples Nacional' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(
      await screen.findByText(/não altera o regime do cadastro da empresa/)
    ).toBeInTheDocument();
  });

  it('UPDATE barrado pela RLS (0 linhas, sem erro) vira erro na UI', async () => {
    const user = userEvent.setup();
    h.respostas['regimes_tributarios:update'] = { data: [], error: null };
    montar();
    await screen.findByText('Lucro Presumido');
    await user.click(screen.getByRole('button', { name: 'Editar regime Lucro Presumido' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(await screen.findByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Nenhuma linha foi alterada')
      )
    );
    expect(toast.success).not.toHaveBeenCalled();
    // confirmação continua aberta para nova tentativa
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeInTheDocument();
  });

  it('exclui somente após confirmação', async () => {
    const user = userEvent.setup();
    h.respostas['regimes_tributarios:delete'] = { data: [{ id: 'r1' }], error: null };
    montar();
    await screen.findByText('Lucro Presumido');
    await user.click(screen.getByRole('button', { name: 'Excluir regime Simples Nacional' }));
    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText(/não é revertido/)).toBeInTheDocument();
    expect(escritas()).toHaveLength(0);
    await user.click(within(dialogo).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(escritas()).toHaveLength(1));
    expect(escritas()[0]).toMatchObject({ op: 'delete' });
    expect(escritas()[0].filtros).toEqual([
      ['id', 'r1'],
      ['empresa_id', EMP],
    ]);
  });

  it('DELETE barrado pela RLS (0 linhas) vira erro na UI', async () => {
    const user = userEvent.setup();
    h.respostas['regimes_tributarios:delete'] = { data: [], error: null };
    montar();
    await screen.findByText('Lucro Presumido');
    await user.click(screen.getByRole('button', { name: 'Excluir regime Simples Nacional' }));
    const dialogo = await screen.findByRole('dialog');
    await user.click(within(dialogo).getByRole('button', { name: 'Excluir' }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringContaining('Nenhuma linha foi alterada')
      )
    );
    expect(toast.success).not.toHaveBeenCalled();
  });
});
