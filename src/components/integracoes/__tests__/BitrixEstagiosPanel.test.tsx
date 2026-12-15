/**
 * `bitrix24_stage_mappings` não tinha tela. O editor lista, valida e grava o
 * mapeamento etapa Bitrix -> status interno (coluna ainda `lalamove_status`).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Chamada = { metodo: string; args: unknown[] };
const { mockFrom, chamadas } = vi.hoisted(() => ({ mockFrom: vi.fn(), chamadas: [] as Chamada[] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));

const { mockToast } = vi.hoisted(() => ({ mockToast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('sonner', () => ({ toast: mockToast }));

const { mockPapel } = vi.hoisted(() => ({ mockPapel: { role: 'admin' as string | null } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ role: mockPapel.role }) }));

import { BitrixEstagiosPanel } from '../BitrixEstagiosPanel';

function builder(resultado: { data: unknown; error: unknown }) {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'order', 'eq', 'insert', 'update', 'delete']) {
    b[m] = vi.fn((...args: unknown[]) => {
      chamadas.push({ metodo: m, args });
      return b;
    });
  }
  b.then = ((ok?: (v: typeof resultado) => unknown, err?: (r: unknown) => unknown) =>
    Promise.resolve(resultado).then(ok as never, err as never)) as never;
  return b;
}

function Wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const WON = {
  id: 'm1',
  bitrix_stage_id: 'C1:WON',
  bitrix_stage_name: 'Negócio ganho',
  lalamove_status: 'pago',
  created_at: '2026-12-01T10:00:00Z',
};

describe('BitrixEstagiosPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chamadas.length = 0;
    mockPapel.role = 'admin';
  });

  it('lista os mapeamentos com o status interno em português', async () => {
    mockFrom.mockImplementation(() => builder({ data: [WON], error: null }));
    render(<BitrixEstagiosPanel />, { wrapper: Wrapper });

    expect(await screen.findByText('C1:WON')).toBeInTheDocument();
    expect(screen.getAllByText('Pago').length).toBeGreaterThan(0);
    expect(mockFrom).toHaveBeenCalledWith('bitrix24_stage_mappings');
  });

  it('estado vazio explica o padrão WON', async () => {
    mockFrom.mockImplementation(() => builder({ data: [], error: null }));
    render(<BitrixEstagiosPanel />, { wrapper: Wrapper });
    expect(await screen.findByText(/Nenhuma etapa mapeada/i)).toBeInTheDocument();
  });

  it('não renderiza nem consulta para papel sem leitura', () => {
    mockPapel.role = 'visualizador';
    const { container } = render(<BitrixEstagiosPanel />, { wrapper: Wrapper });
    expect(container).toBeEmptyDOMElement();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('operacional vê a lista mas não o formulário de edição', async () => {
    mockPapel.role = 'operacional';
    mockFrom.mockImplementation(() => builder({ data: [WON], error: null }));
    render(<BitrixEstagiosPanel />, { wrapper: Wrapper });
    expect(await screen.findByText('C1:WON')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Adicionar/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Só administradores e o financeiro editam/i)).toBeInTheDocument();
  });

  it('recusa etapa duplicada sem gravar', async () => {
    mockFrom.mockImplementation(() => builder({ data: [WON], error: null }));
    render(<BitrixEstagiosPanel />, { wrapper: Wrapper });
    await screen.findByText('C1:WON');

    await userEvent.type(screen.getByLabelText(/ID da etapa/i), ' c1:won');
    await userEvent.click(screen.getByRole('button', { name: /Adicionar/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/já está mapeada/i);
    expect(chamadas.some((c) => c.metodo === 'insert')).toBe(false);
  });

  it('exige o status interno', async () => {
    mockFrom.mockImplementation(() => builder({ data: [], error: null }));
    render(<BitrixEstagiosPanel />, { wrapper: Wrapper });
    await screen.findByText(/Nenhuma etapa mapeada/i);

    await userEvent.type(screen.getByLabelText(/ID da etapa/i), 'C1:NEW');
    await userEvent.click(screen.getByRole('button', { name: /Adicionar/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Escolha o status interno/i);
    expect(chamadas.some((c) => c.metodo === 'insert')).toBe(false);
  });

  it('exclui após confirmação e avisa se a RLS negar', async () => {
    let n = 0;
    mockFrom.mockImplementation(() =>
      builder(n++ === 0 ? { data: [WON], error: null } : { data: [], error: null })
    );
    render(<BitrixEstagiosPanel />, { wrapper: Wrapper });

    await userEvent.click(await screen.findByRole('button', { name: /Excluir etapa C1:WON/i }));
    await userEvent.click(await screen.findByRole('button', { name: 'Excluir' }));

    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith('Sem permissão para excluir.')
    );
    expect(chamadas.some((c) => c.metodo === 'delete')).toBe(true);
  });
});
