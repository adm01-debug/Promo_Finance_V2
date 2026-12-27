import type { MouseEvent } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const { deleteConversa, estavel } = vi.hoisted(() => ({
  deleteConversa: vi.fn(),
  estavel: {
    conversas: {
      data: [{ id: 'conv-1', titulo: 'Fluxo de caixa de março', updated_at: '2026-03-01' }],
      isLoading: false,
    },
    mensagens: { data: [{ id: 'm1', role: 'assistant', content: 'x', created_at: '2026-01-01', actions: [{ type: 'criar_conta_pagar', descricao: 'Luz', valor: 10 }], actions_executed: false }] as unknown[] },
    filtros: {
      values: { searchQuery: '', dateFilter: 'all' },
      setField: () => {},
      reset: () => {},
    },
    contexto: { resumoFinanceiro: null, isLoading: false },
  },
}));


const S = vi.hoisted(() => ({ escritas: [] as { t: string; p: Record<string, unknown> }[], lidas: [] as string[], vinculos: [] as unknown[], erro: null as null | { message: string }, marcou: 0, toasts: [] as string[], atraso: 0 }));
vi.mock('sonner', () => { const f = (k: string) => (m: string) => S.toasts.push(k + ': ' + m); return { toast: { success: f('ok'), error: f('erro'), info: f('info') } }; });
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: 'eu' } } }) },
  from: (t: string) => { const q: Record<string, unknown> = {}; S.lidas.push(t);
    for (const m of ['select', 'eq', 'limit', 'in']) q[m] = () => q;
    q.order = () => new Promise((r) => setTimeout(() => r({ data: S.vinculos, error: null }), S.atraso));
    q.maybeSingle = async () => ({ data: { id: 'PRIMEIRA-DO-BANCO' }, error: null });
    q.insert = async (p: Record<string, unknown>) => { S.escritas.push({ t, p }); return { error: S.erro }; };
    return q; } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'eu' } }) }));
vi.mock('@/hooks/useExpertContext', () => ({ useExpertContext: () => estavel.contexto }));
vi.mock('@/hooks/useExpertConversations', () => ({
  useExpertConversations: () => estavel.conversas, useExpertMessages: () => estavel.mensagens,
  useCreateConversation: () => ({ mutateAsync: vi.fn() }), useUpdateConversation: () => ({ mutate: vi.fn() }),
  useDeleteConversation: () => ({ mutate: deleteConversa }), useSaveMessage: () => ({ mutateAsync: vi.fn() }),
  useUpdateMessageActions: () => ({ mutate: () => { S.marcou++; } }) }));
vi.mock('@/hooks/useManagedFilters', () => ({ useManagedFilters: () => estavel.filtros }));
vi.mock('@/components/filters/ClearFiltersButton', () => ({ ClearFiltersButton: () => null }));
vi.mock('@/components/expert/ExpertPromptComposer', () => ({ ExpertPromptComposer: () => null }));
vi.mock('@/components/expert/ProactiveSuggestions', () => ({ ProactiveSuggestions: () => null }));
vi.mock('@/components/expert/ExpertWelcomeScreen', () => ({ ExpertWelcomeScreen: () => null }));
vi.mock('@/components/expert/ExpertHistoryPanel', () => ({ ExpertHistoryPanel: () => null }));
const A = vi.hoisted(() => ({ acoes: [] as Record<string, unknown>[] }));
import Expert from '@/pages/Expert';
import { EmpresaScopeProvider } from '@/contexts/EmpresaScopeContext';
const v = (id: string, nome: string, ativo = true) => ({ id: 'v' + id, empresa_id: id, role: 'admin', is_default: id === 'e1', provisioned_via: 'manual', ativo: true, empresa: { id, razao_social: nome, nome_fantasia: null, cnpj: 'c' + id, ativo } });
const abre = async (espera = 60) => { render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><EmpresaScopeProvider><Expert /></EmpresaScopeProvider></MemoryRouter></QueryClientProvider>); await new Promise((r) => setTimeout(r, espera)); };
const fim = (n: string) => console.log(`RESULTADO ${n}: gravou=${JSON.stringify(S.escritas.map((e) => [e.t, e.p.empresa_id]))} procurou_empresas=${S.lidas.includes('empresas')} avisos=${JSON.stringify(S.toasts)} marcada=${S.marcou}`);
beforeEach(() => { S.escritas = []; S.lidas = []; S.erro = null; S.marcou = 0; S.toasts = []; S.atraso = 0; sessionStorage.clear(); localStorage.clear(); A.acoes = [{ type: 'criar_conta_pagar', descricao: 'Luz', valor: 10, empresa_id: 'e1', empresa: 'Matriz' }]; S.vinculos = [v('e1', 'Matriz'), v('e2', 'Brasil Marcas')]; });
describe('duplo clique com o botao de verdade', () => {
  for (const delay of [0, 30, 120]) it('intervalo ' + delay, async () => { S.vinculos = [v('e1', 'Matriz')]; await abre(); const p0 = await screen.findByText('Ações disponíveis'); const b = p0.parentElement!.querySelector('button')!; const u = userEvent.setup({ delay }); await u.dblClick(b); await new Promise((r) => setTimeout(r, 200)); fim('botao "' + b.textContent + '" intervalo ' + delay); });
  it('banco recusa: o que aparece e se da para tentar de novo', async () => { S.vinculos = [v('e1', 'Matriz')]; S.erro = { message: 'new row violates row-level security policy' }; await abre(); const p0 = await screen.findByText('Ações disponíveis'); const b = p0.parentElement!.querySelector('button')!; await userEvent.click(b); await new Promise((r) => setTimeout(r, 200)); fim('recusa do banco; botao desativado depois=' + (b as HTMLButtonElement).disabled + ' rotulo=' + !!screen.queryByText('Ações executadas')); });
});
