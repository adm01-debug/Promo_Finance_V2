import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Retornos estáveis entre renders: a página tem efeitos que dependem de
// `data`/`values` e um objeto novo por render vira loop.
const { executar, marcar, estavel } = vi.hoisted(() => ({
  executar: vi.fn(),
  marcar: vi.fn(),
  estavel: {
    conversas: {
      data: [{ id: 'conv-1', titulo: 'Fluxo de caixa de março', updated_at: '2026-03-01' }],
      isLoading: false,
    },
    mensagens: {
      data: [
        {
          id: 'm1',
          role: 'assistant',
          content: 'Criar a conta?',
          created_at: '2026-03-01',
          actions: [{ type: 'criar_alerta' }],
          actions_executed: false,
        },
      ],
    },
    filtros: {
      values: { searchQuery: '', dateFilter: 'all' },
      setField: () => {},
      reset: () => {},
    },
    contexto: { resumoFinanceiro: null, isLoading: false },
  },
}));

vi.mock('@/hooks/usePerguntarEmpresa', () => ({
  usePerguntarEmpresa: () => ({ perguntarEmpresa: vi.fn(), empresaDialog: null }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/hooks/useExpertContext', () => ({
  useExpertContext: () => estavel.contexto,
}));
vi.mock('@/hooks/useExpertActions', () => ({
  acaoPedeEmpresa: () => false,
  useExpertActions: () => ({
    executeAction: executar,
    parseActionsFromMessage: () => [],
    getCleanContent: (s: string) => s,
  }),
}));
vi.mock('@/hooks/useExpertConversations', () => ({
  useExpertConversations: () => estavel.conversas,
  useExpertMessages: () => estavel.mensagens,
  useCreateConversation: () => ({ mutateAsync: vi.fn() }),
  useUpdateConversation: () => ({ mutate: vi.fn() }),
  useDeleteConversation: () => ({ mutate: vi.fn() }),
  useSaveMessage: () => ({ mutateAsync: vi.fn() }),
  useUpdateMessageActions: () => ({ mutate: marcar }),
}));
vi.mock('@/hooks/useManagedFilters', () => ({
  useManagedFilters: () => estavel.filtros,
}));
vi.mock('@/components/filters/ClearFiltersButton', () => ({ ClearFiltersButton: () => null }));
vi.mock('@/components/expert/ExpertPromptComposer', () => ({ ExpertPromptComposer: () => null }));
vi.mock('@/components/expert/ProactiveSuggestions', () => ({ ProactiveSuggestions: () => null }));
vi.mock('@/components/expert/ExpertChatMessages', () => ({
  ExpertChatMessages: (p: {
    messages: { id: string; actions: unknown[]; actionsExecuted?: boolean }[];
    onExecuteActions: (id: string, acoes: unknown[]) => void;
  }) => (
    <>
      {p.messages.map((m) => (
        <button key={m.id} onClick={() => p.onExecuteActions(m.id, m.actions)}>
          {m.actionsExecuted ? 'executadas' : 'disponível'}
        </button>
      ))}
    </>
  ),
}));
vi.mock('@/components/expert/ExpertWelcomeScreen', () => ({ ExpertWelcomeScreen: () => null }));
vi.mock('@/components/expert/ExpertHistoryPanel', () => ({
  ExpertHistoryPanel: () => null,
}));

import { toast } from 'sonner';
import Expert from '@/pages/Expert';

const executarAcao = async () => {
  render(
    <MemoryRouter>
      <Expert />
    </MemoryRouter>
  );
  fireEvent.click(await screen.findByText('disponível'));
  await waitFor(() => expect(executar).toHaveBeenCalled());
};

describe('Expert - ação recusada pelo banco', () => {
  beforeEach(() => vi.clearAllMocks());

  it('diz o motivo e o botão continua disponível', async () => {
    executar.mockResolvedValue({ success: false, message: 'Empresa inativa' });
    await executarAcao();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Empresa inativa'));
    expect(screen.getByText('disponível')).toBeInTheDocument();
    expect(marcar).not.toHaveBeenCalled();
  });

  it('aceita fica como executada', async () => {
    executar.mockResolvedValue({ success: true, message: 'ok' });
    await executarAcao();
    expect(await screen.findByText('executadas')).toBeInTheDocument();
  });
});
