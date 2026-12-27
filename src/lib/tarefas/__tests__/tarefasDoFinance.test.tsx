/**
 * RB-024 — a tela de tarefas do Finance.
 *
 * 1. `useUsuarioTarefasId`: quem é "eu" para o módulo é o `colaborador_id` de
 *    `acesso_usuario` (pessoa do DP), não o id do login.
 * 2. `registrarTarefasDoFinance`: liga o módulo ao `sistema = 'finance'`, uma vez.
 * 3. O módulo REAL (cópia em src/vendor/promo-tarefas) monta com os componentes
 *    de interface do Finance e mostra o cartão "Pagar fornecedor" no quadro
 *    Contas a Pagar, com as colunas da migration 20261224000990.
 */
import { cleanup, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  authUserId: 'auth-1' as string | null,
  resposta: {
    data: null as { colaborador_id?: string | null; valido_ate?: string | null } | null,
    error: null as unknown,
  },
  resolveu: false,
  chamadas: [] as { tabela: string; select?: string; eq: [string, unknown][] }[],
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), dismiss: vi.fn() },
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: h.authUserId ? { id: h.authUserId } : null }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const chamada: { tabela: string; select?: string; eq: [string, unknown][] } = {
        tabela,
        eq: [],
      };
      h.chamadas.push(chamada);
      const b: Record<string, unknown> = {};
      b.select = vi.fn((colunas: string) => {
        chamada.select = colunas;
        return b;
      });
      b.eq = vi.fn((coluna: string, valor: unknown) => {
        chamada.eq.push([coluna, valor]);
        return b;
      });
      b.maybeSingle = vi.fn(async () => {
        h.resolveu = true;
        return h.resposta;
      });
      return b;
    },
  },
}));

import { TooltipProvider } from '@/components/ui/tooltip';
import { useUsuarioTarefasId } from '@/hooks/useUsuarioTarefasId';
import {
  TasksModule,
  obterAdaptadorTarefas,
  registrarAdaptadorTarefas,
  type FonteDeTarefas,
  type LinhaTarefa,
} from '@/vendor/promo-tarefas';
import type { ConfigQuadros } from '@/vendor/promo-tarefas/hooks/tasks/colunasPorTime';

function comQueryClient(): { wrapper: ({ children }: { children: ReactNode }) => ReactNode } {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    wrapper: ({ children }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>,
  };
}

afterEach(() => {
  cleanup();
  vi.mocked(window.localStorage.getItem).mockReset();
});

describe('useUsuarioTarefasId', () => {
  beforeEach(() => {
    h.authUserId = 'auth-1';
    h.resposta = { data: null, error: null };
    h.resolveu = false;
    h.chamadas.length = 0;
  });

  it('devolve o colaborador_id do vínculo ativo em acesso_usuario', async () => {
    h.resposta = { data: { colaborador_id: 'colab-7', valido_ate: null }, error: null };
    const { result } = renderHook(() => useUsuarioTarefasId(), comQueryClient());
    await waitFor(() => expect(result.current).toBe('colab-7'));

    expect(h.chamadas).toHaveLength(1);
    expect(h.chamadas[0].tabela).toBe('acesso_usuario');
    expect(h.chamadas[0].select).toBe('colaborador_id, valido_ate');
    expect(h.chamadas[0].eq).toEqual([
      ['auth_user_id', 'auth-1'],
      ['ativo', true],
    ]);
  });

  it('devolve vazio sem vínculo ou com valido_ate vencido', async () => {
    const primeiro = renderHook(() => useUsuarioTarefasId(), comQueryClient());
    await waitFor(() => expect(h.resolveu).toBe(true));
    expect(primeiro.result.current).toBe('');

    h.resolveu = false;
    h.resposta = {
      data: {
        colaborador_id: 'colab-7',
        valido_ate: new Date(Date.now() - 86_400_000).toISOString(),
      },
      error: null,
    };
    const segundo = renderHook(() => useUsuarioTarefasId(), comQueryClient());
    await waitFor(() => expect(h.resolveu).toBe(true));
    expect(segundo.result.current).toBe('');
  });

  it('não consulta quando não há usuário logado', async () => {
    h.authUserId = null;
    const { result } = renderHook(() => useUsuarioTarefasId(), comQueryClient());
    await Promise.resolve();
    expect(h.chamadas).toHaveLength(0);
    expect(result.current).toBe('');
  });
});

describe('registrarTarefasDoFinance', () => {
  it("registra o adaptador com sistema 'finance', a identidade do DP e a aba de regras", async () => {
    const mod = await import('@/lib/tarefas/registrarTarefas');
    mod.registrarTarefasDoFinance();
    const primeiro = obterAdaptadorTarefas();
    mod.registrarTarefasDoFinance();

    expect(mod.SISTEMA_TAREFAS).toBe('finance');
    expect(obterAdaptadorTarefas()).toBe(primeiro);
    expect(primeiro.useUsuarioId).toBe(useUsuarioTarefasId);
    expect(typeof primeiro.fonte.listar).toBe('function');
    expect(typeof primeiro.fonte.listarQuadros).toBe('function');
    expect(primeiro.regras).toBeTruthy();
  });
});

describe('quadro Contas a Pagar na tela do Finance (módulo real)', () => {
  const linha = (over: Partial<LinhaTarefa>): LinhaTarefa => ({
    id: 'x',
    title: 'x',
    description: null,
    status: 'todo',
    priority: 'medium',
    due_date: null,
    remind_at: null,
    notified_at: null,
    waiting_reason: null,
    position: 0,
    started_at: null,
    status_changed_at: '2026-12-24T00:00:00Z',
    completed_at: null,
    contact_id: null,
    created_by: 'clarkson',
    assigned_to: 'clarkson',
    created_at: '2026-12-24T00:00:00Z',
    updated_at: '2026-12-24T00:00:00Z',
    ...over,
  });

  // Mesmos nomes e status da migration 20261224000990_promo_tarefas_quadros_financeiro.sql.
  const COLUNAS: Array<[string, string, LinhaTarefa['status']]> = [
    ['c-futuras', 'Futuras / aguardando gatilho', 'backlog'],
    ['c-pedidos', 'Pedidos de pagamento', 'backlog'],
    ['c-aprovacao', 'Aguardando aprovação', 'waiting'],
    ['c-pagar', 'Pagar', 'doing'],
    ['c-bloqueado', 'Bloqueado: motivo', 'waiting'],
    ['c-pago', 'Pago', 'done'],
    ['c-cancelado', 'Cancelado', 'cancelled'],
  ];
  const CONFIG: ConfigQuadros = {
    quadros: [
      {
        id: 'q-pagar',
        sistema: 'finance',
        time_id: 'financeiro',
        nome: 'Contas a Pagar',
        ativo: true,
        slug: 'contas-a-pagar',
        posicao: 0,
      },
    ],
    colunas: COLUNAS.map(([id, nome, status], posicao) => ({
      id,
      quadro_id: 'q-pagar',
      nome,
      status: status as ConfigQuadros['colunas'][number]['status'],
      posicao,
      limite_cartoes: null,
      ativo: true,
    })),
  };
  const TITULO = 'Pagar fornecedor ACME Brindes — OC PED-0042, parcela 1';

  beforeEach(() => {
    // O setup de teste do Finance troca o localStorage por funções vazias: o modo
    // Quadro (chave `tasks-mode` do módulo) precisa ser devolvido aqui.
    vi.mocked(window.localStorage.getItem).mockImplementation((chave: string) =>
      chave === 'tasks-mode' ? 'board' : null
    );
    window.history.replaceState(null, '', '/tarefas');
    const fonte: FonteDeTarefas = {
      listar: vi.fn(async () => [
        linha({
          id: 't-1',
          title: TITULO,
          quadro_id: 'q-pagar',
          coluna_id: 'c-pedidos',
          status: 'backlog',
        }),
      ]),
      listarParaBadge: vi.fn(async () => []),
      inserir: vi.fn(async () => 'novo'),
      atualizar: vi.fn(async () => {}),
      atualizarContando: vi.fn(async () => 1),
      gravarPosicoes: vi.fn(async () => {}),
      assinarMudancas: vi.fn(() => () => {}),
      listarQuadros: vi.fn(async (): Promise<ConfigQuadros> => CONFIG),
    };
    registrarAdaptadorTarefas({ fonte, useUsuarioId: () => 'clarkson' });
  });

  it('mostra o quadro, as 7 colunas e o cartão "Pagar fornecedor" na coluna Pedidos de pagamento', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <MemoryRouter>
        <TooltipProvider>
          <QueryClientProvider client={qc}>
            <TasksModule />
          </QueryClientProvider>
        </TooltipProvider>
      </MemoryRouter>
    );

    const select = await screen.findByTestId('board-quadro-select');
    expect(within(select).getAllByRole('option')[0].textContent).toBe('Contas a Pagar');

    await waitFor(() =>
      expect(
        Array.from(document.querySelectorAll('[data-coluna-id]')).map((el) =>
          el.getAttribute('data-coluna-id')
        )
      ).toEqual(COLUNAS.map(([id]) => id))
    );
    const coluna = document.querySelector('[data-coluna-id="c-pedidos"]') as HTMLElement;
    expect(within(coluna).getByText(TITULO)).toBeTruthy();
  });
});
