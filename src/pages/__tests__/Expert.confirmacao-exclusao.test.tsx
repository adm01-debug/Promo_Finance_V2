/**
 * E-117 - Expert: excluir conversa do histórico pede confirmação; a mutação só
 * roda ao confirmar. Filhos visuais e hooks de dados mockados - o alvo é a
 * página ligar a lixeira do painel ao useConfirm.
 */
import type { MouseEvent } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Retornos estáveis entre renders: a página tem efeitos que dependem de
// `data`/`values` e um objeto novo por render vira loop.
const { deleteConversa, estavel } = vi.hoisted(() => ({
  deleteConversa: vi.fn(),
  estavel: {
    conversas: {
      data: [{ id: 'conv-1', titulo: 'Fluxo de caixa de março', updated_at: '2026-03-01' }],
      isLoading: false,
    },
    mensagens: { data: [] },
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
  useExpertActions: () => ({
    executeAction: vi.fn(),
    parseActionsFromMessage: () => [],
    getCleanContent: (s: string) => s,
  }),
}));
vi.mock('@/hooks/useExpertConversations', () => ({
  useExpertConversations: () => estavel.conversas,
  useExpertMessages: () => estavel.mensagens,
  useCreateConversation: () => ({ mutateAsync: vi.fn() }),
  useUpdateConversation: () => ({ mutate: vi.fn() }),
  useDeleteConversation: () => ({ mutate: deleteConversa }),
  useSaveMessage: () => ({ mutateAsync: vi.fn() }),
  useUpdateMessageActions: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/hooks/useManagedFilters', () => ({
  useManagedFilters: () => estavel.filtros,
}));
vi.mock('@/components/filters/ClearFiltersButton', () => ({ ClearFiltersButton: () => null }));
vi.mock('@/components/expert/ExpertPromptComposer', () => ({ ExpertPromptComposer: () => null }));
vi.mock('@/components/expert/ProactiveSuggestions', () => ({ ProactiveSuggestions: () => null }));
vi.mock('@/components/expert/ExpertChatMessages', () => ({ ExpertChatMessages: () => null }));
vi.mock('@/components/expert/ExpertWelcomeScreen', () => ({ ExpertWelcomeScreen: () => null }));
vi.mock('@/components/expert/ExpertHistoryPanel', () => ({
  ExpertHistoryPanel: ({
    onDeleteConversation,
  }: {
    onDeleteConversation: (id: string, e: MouseEvent) => void;
  }) => (
    <button type="button" onClick={(e) => onDeleteConversation('conv-1', e)}>
      lixeira conv-1
    </button>
  ),
}));

import Expert from '@/pages/Expert';

beforeEach(() => vi.clearAllMocks());

describe('Expert - excluir conversa (E-117)', () => {
  it('pede confirmação com o título; cancelar mantém, confirmar exclui', async () => {
    render(
      <MemoryRouter>
        <Expert />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByText('lixeira conv-1'));
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Excluir a conversa "Fluxo de caixa de março"?'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(deleteConversa).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('lixeira conv-1'));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(deleteConversa).toHaveBeenCalledWith('conv-1'));
  });
});
