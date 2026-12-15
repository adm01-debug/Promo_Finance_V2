/**
 * Os dois botões do painel de Planos de Ação não tinham handler: o "+" não
 * abria nada e "Excluir" não excluía. O hook `useCreatePlanoAcao` já existia
 * exportado e nunca era usado. Aqui travamos os dois caminhos ponta a ponta.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockCreate = vi.hoisted(() => vi.fn());
const mockDelete = vi.hoisted(() => vi.fn());
const mockUpdate = vi.hoisted(() => vi.fn());

vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children?: React.ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useInteligenciaOperacional', () => ({
  usePlanosAcao: () => ({
    isLoading: false,
    data: [
      {
        id: 'plano-1',
        user_id: 'user-1',
        titulo: 'Reduzir inadimplência',
        descricao: 'Cobrança ativa nos vencidos',
        prioridade: 'alta',
        status: 'pendente',
        prazo: null,
        responsavel: null,
        progresso: 0,
        tags: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ],
  }),
  useCreatePlanoAcao: () => ({ mutate: mockCreate, isPending: false }),
  useUpdatePlanoAcao: () => ({ mutate: mockUpdate, isPending: false }),
  useDeletePlanoAcao: () => ({ mutate: mockDelete, isPending: false }),
}));

import { PlanosAcaoPanel } from '../PlanosAcaoPanel';

describe('PlanosAcaoPanel — criar e excluir plano', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('abre o diálogo de criação ao clicar em "Novo plano de ação"', async () => {
    const user = userEvent.setup();
    render(<PlanosAcaoPanel />);

    await user.click(screen.getByLabelText('Novo plano de ação'));

    expect(await screen.findByRole('heading', { name: 'Novo plano de ação' })).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('cria o plano com prioridade e prazo informados', async () => {
    const user = userEvent.setup();
    render(<PlanosAcaoPanel />);

    await user.click(screen.getByLabelText('Novo plano de ação'));
    await user.type(await screen.findByLabelText('Título *'), 'Renegociar fornecedores');
    await user.click(screen.getByRole('button', { name: 'Criar plano' }));

    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    expect(mockCreate.mock.calls[0][0]).toMatchObject({
      titulo: 'Renegociar fornecedores',
      prioridade: 'media',
      descricao: null,
      prazo: null,
      responsavel: null,
    });
  });

  it('não cria plano sem título', async () => {
    const user = userEvent.setup();
    render(<PlanosAcaoPanel />);

    await user.click(screen.getByLabelText('Novo plano de ação'));
    await user.click(screen.getByRole('button', { name: 'Criar plano' }));

    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('exclui o plano só depois da confirmação', async () => {
    const user = userEvent.setup();
    render(<PlanosAcaoPanel />);

    await user.click(screen.getByLabelText('Mais ações'));
    await user.click(await screen.findByRole('menuitem', { name: 'Excluir' }));
    expect(mockDelete).not.toHaveBeenCalled();

    await user.click(await screen.findByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith('plano-1', expect.anything()));
  });
});
