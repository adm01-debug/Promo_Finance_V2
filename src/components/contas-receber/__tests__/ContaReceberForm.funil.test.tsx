import { useEffect, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const { insertConta, insertFunil } = vi.hoisted(() => ({
  insertConta: vi.fn(),
  insertFunil: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
    from: (tabela: string) => ({
      insert: tabela === 'frontend_performance_logs' ? insertFunil : insertConta,
    }),
  },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useFinancialData', () => ({
  useClientes: () => ({}),
  useCentrosCusto: () => ({}),
  useContasBancarias: () => ({}),
  useEmpresas: () => ({}),
}));
vi.mock('@/hooks/useVendedores', () => ({ useVendedoresAtivos: () => ({}) }));
vi.mock('@/hooks/useCategorias', () => ({ useCategorias: () => ({ categoriasReceita: [] }) }));
vi.mock('@/hooks/useConfetti', () => ({ useConfetti: () => ({ celebrateReceipt: vi.fn() }) }));
vi.mock('@/lib/sound-feedback', () => ({ sounds: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/navigation/unsaved-guard-context', () => ({
  useUnsavedChangesGuard: vi.fn(),
}));
vi.mock('@/hooks/useRascunhoFormulario', () => ({
  useRascunhoFormulario: () => ({
    rascunhoEm: null,
    recuperar: vi.fn(),
    descartar: vi.fn(),
    limpar: vi.fn(),
  }),
}));
vi.mock('../ContaReceberFormFields', () => ({
  ContaReceberFormFields: ({
    form,
  }: {
    form: { setValue: (campo: string, valor: unknown) => void };
  }) => {
    useEffect(() => {
      form.setValue('cliente_nome', 'Cliente Teste');
      form.setValue('descricao', 'Venda');
      form.setValue('valor', 100);
      form.setValue('data_vencimento', '2027-01-31');
      form.setValue('empresa_id', 'emp-1');
    });
    return null;
  },
}));

import { ContaReceberForm } from '../ContaReceberForm';

function Tela() {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button onClick={() => setAberto(true)}>nova</button>
      <ContaReceberForm open={aberto} onOpenChange={setAberto} />
    </>
  );
}

const fases = () =>
  insertFunil.mock.calls.map(([l]) => (l as { navigation_type: string }).navigation_type);

async function lancarConta() {
  fireEvent.click(screen.getByText('nova'));
  const formulario = (await screen.findByRole('dialog')).querySelector('form');
  if (!formulario) throw new Error('formulário não renderizou');
  fireEvent.submit(formulario);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

describe('ContaReceberForm: funil de tarefas (N-157)', () => {
  beforeEach(() => {
    // O setup global troca o sessionStorage por mocks vazios; aqui ele precisa guardar.
    const guardado = new Map<string, string>();
    vi.mocked(sessionStorage.getItem).mockImplementation((k) => guardado.get(k) ?? null);
    vi.mocked(sessionStorage.setItem).mockImplementation((k, v) => void guardado.set(k, v));
    vi.mocked(sessionStorage.removeItem).mockImplementation((k) => void guardado.delete(k));
    insertConta.mockReset().mockResolvedValue({ error: null });
    insertFunil.mockReset().mockResolvedValue({ error: null });
  });

  it('conta salva conta como concluída, na primeira e na segunda vez', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <Tela />
        </MemoryRouter>
      </QueryClientProvider>
    );
    await lancarConta();
    await lancarConta();

    await waitFor(() => expect(fases()).toHaveLength(4));
    expect(fases()).toEqual(['iniciar', 'concluir', 'iniciar', 'concluir']);
  });
});
