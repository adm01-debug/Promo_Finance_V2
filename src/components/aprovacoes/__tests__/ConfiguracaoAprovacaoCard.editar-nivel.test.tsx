/**
 * Governança de aprovação: o nível sequencial precisa ser editável — antes só
 * dava para excluir e recriar (useUpdateFluxoNivel não tinha consumidor).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, nivel, criarMutate, updateMutate, excluirMutate } = vi.hoisted(() => ({
  auth: { currentEmpresaId: 'empresa-1' },
  nivel: {
    id: 'nivel-7',
    empresa_id: 'empresa-1',
    ordem: 1,
    nome: 'Diretoria',
    descricao: 'Acima de 10k',
    valor_minimo: 10000,
    aprovadores_obrigatorios: 2,
  },
  criarMutate: vi.fn(),
  updateMutate: vi.fn((_vars: unknown, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.()),
  excluirMutate: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useAprovacoes', () => ({
  useConfiguracaoAprovacaoEditavel: () => ({
    data: {
      id: 'cfg-1',
      empresa_id: 'empresa-1',
      valor_minimo_aprovacao: 5000,
      aprovadores_obrigatorios: 1,
      ativo: true,
    },
    isLoading: false,
  }),
  useUpdateConfiguracaoAprovacao: () => ({ mutate: vi.fn(), isPending: false }),
  useFluxosNiveis: () => ({ data: [nivel], isLoading: false }),
  useCriarFluxoNivel: () => ({ mutate: criarMutate, isPending: false }),
  useExcluirFluxoNivel: () => ({ mutate: excluirMutate, isPending: false }),
  useUpdateFluxoNivel: () => ({ mutate: updateMutate, isPending: false }),
}));

import { ConfiguracaoAprovacaoCard } from '../ConfiguracaoAprovacaoCard';

function renderizar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <ConfiguracaoAprovacaoCard />
    </QueryClientProvider>
  );
}

describe('ConfiguracaoAprovacaoCard — edição de nível sequencial', () => {
  beforeEach(() => {
    criarMutate.mockClear();
    updateMutate.mockClear();
    excluirMutate.mockClear();
  });

  it('abre o nível existente preenchido e salva pelo update', async () => {
    renderizar();

    fireEvent.click(await screen.findByLabelText('Editar nível'));

    expect(screen.getByDisplayValue('Diretoria')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Acima de 10k')).toBeInTheDocument();
    expect(screen.getByDisplayValue('10000')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(updateMutate).toHaveBeenCalledTimes(1));
    expect(updateMutate.mock.calls[0][0]).toEqual({
      id: 'nivel-7',
      nome: 'Diretoria',
      descricao: 'Acima de 10k',
      valor_minimo: 10000,
      aprovadores_obrigatorios: 2,
    });
    expect(criarMutate).not.toHaveBeenCalled();
  });

  it('nome alterado vai no update, não cria um nível novo', async () => {
    renderizar();

    fireEvent.click(await screen.findByLabelText('Editar nível'));
    const campoNome = screen.getByDisplayValue('Diretoria');
    fireEvent.change(campoNome, { target: { value: 'Presidência' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(updateMutate).toHaveBeenCalledTimes(1));
    expect(updateMutate.mock.calls[0][0]).toMatchObject({ id: 'nivel-7', nome: 'Presidência' });
    expect(criarMutate).not.toHaveBeenCalled();
  });
});
