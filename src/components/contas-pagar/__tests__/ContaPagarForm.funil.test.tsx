import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { insertFunil, criar } = vi.hoisted(() => ({ insertFunil: vi.fn(), criar: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getUser: () => Promise.resolve({ data: { user: { id: 'u1' } } }) },
    from: () => ({ insert: insertFunil }),
  },
}));
vi.mock('@/hooks/useFinancialData', () => ({
  useCentrosCusto: () => ({}),
  useContasBancarias: () => ({}),
  useEmpresas: () => ({}),
  useCreateContaPagar: () => ({ mutate: criar, isPending: false }),
  useUpdateContaPagar: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useCategorias', () => ({ useCategorias: () => ({ categoriasDespesa: [] }) }));
vi.mock('@/hooks/useProcessarNFOCR', () => ({ useProcessarNFMutation: () => ({}) }));
vi.mock('@/components/wrappers/CelebrationActions', () => ({
  useCelebrations: () => ({ celebrateSuccess: vi.fn() }),
}));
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
vi.mock('../LeitorCodigoBarras', () => ({ LeitorCodigoBarras: () => null }));
vi.mock('@/components/custom-fields/CustomFieldsPanel', () => ({ CustomFieldsPanel: () => null }));
vi.mock('../ContaPagarFormFormulario', () => ({
  ContaPagarFormFormulario: ({
    onSubmit,
    requestClose,
  }: {
    onSubmit: (dados: unknown) => void;
    requestClose: (aberto: boolean) => void;
  }) => (
    <>
      <button onClick={() => onSubmit({ descricao: 'Aluguel' })}>salvar</button>
      <button onClick={() => requestClose(false)}>cancelar</button>
    </>
  ),
}));

import { ContaPagarForm } from '../ContaPagarForm';

function Tela() {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button onClick={() => setAberto(true)}>nova</button>
      <ContaPagarForm open={aberto} onOpenChange={setAberto} />
    </>
  );
}

const fases = () =>
  insertFunil.mock.calls.map(([l]) => (l as { navigation_type: string }).navigation_type);

async function abrirE(botao: string) {
  fireEvent.click(screen.getByText('nova'));
  fireEvent.click(await screen.findByText(botao));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

describe('ContaPagarForm: funil de tarefas (N-157)', () => {
  beforeEach(() => {
    // O setup global troca o sessionStorage por mocks vazios; aqui ele precisa guardar.
    const guardado = new Map<string, string>();
    vi.mocked(sessionStorage.getItem).mockImplementation((k) => guardado.get(k) ?? null);
    vi.mocked(sessionStorage.setItem).mockImplementation((k, v) => void guardado.set(k, v));
    vi.mocked(sessionStorage.removeItem).mockImplementation((k) => void guardado.delete(k));
    insertFunil.mockReset().mockResolvedValue({ error: null });
    criar
      .mockReset()
      .mockImplementation((_dados, opcoes: { onSuccess: () => void }) => opcoes.onSuccess());
  });

  it('conta salva é conclusão, sempre; fechar sem salvar é abandono', async () => {
    render(
      <MemoryRouter>
        <Tela />
      </MemoryRouter>
    );
    await abrirE('salvar');
    await abrirE('salvar');
    await abrirE('cancelar');

    await waitFor(() => expect(fases()).toHaveLength(6));
    expect(fases()).toEqual(['iniciar', 'concluir', 'iniciar', 'concluir', 'iniciar', 'abandonar']);
  });
});
