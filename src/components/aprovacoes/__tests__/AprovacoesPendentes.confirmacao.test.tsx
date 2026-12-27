/**
 * N-133 - aprovar pagamento passa por confirmação com valor, fornecedor e
 * empresa; só aprova depois de confirmar.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({
  aprovar: vi.fn(),
  nomes: ['Ana Compras'],
  pediu: [] as [string, string][],
}));

vi.mock('@/hooks/useSituacaoAprovacaoConta', () => ({
  useSituacaoAprovacaoConta: () => ({ data: undefined }),
}));
vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    }
  ),
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('@/hooks/useAprovacoes', () => ({
  useSolicitacoesPendentes: () => ({
    isLoading: false,
    data: [
      {
        id: 's1',
        conta_pagar_id: 'cp1',
        solicitado_por: 'u1',
        solicitado_em: '2026-11-30T10:00:00',
        status: 'pendente',
        nivel_atual: 1,
        total_niveis: 1,
        assinaturas: [],
        conta_pagar: {
          id: 'cp1',
          descricao: 'Brindes Natal',
          valor: 12480,
          fornecedor_nome: 'ACME LTDA',
          data_vencimento: '2026-12-10',
          status: 'pendente',
          empresa_id: 'e1',
        },
      },
    ],
  }),
  useAprovarSolicitacao: () => ({ mutate: mocks.aprovar, isPending: false }),
  useRejeitarSolicitacao: () => ({ mutate: vi.fn(), isPending: false }),
  useComentariosAprovacao: () => ({ data: [] }),
  useAdicionarComentario: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useProfilesByIds', async (original) => ({
  ...(await original<typeof import('@/hooks/useProfilesByIds')>()),
  useProfilesByIds: () => ({
    data: new Map(mocks.nomes.map((nome) => ['u1', { id: 'u1', email: null, full_name: nome }])),
  }),
}));
vi.mock('@/hooks/useQuemPediu', () => ({ useQuemPediu: () => ({ data: new Map(mocks.pediu) }) }));
vi.mock('@/hooks/useUserEmpresas', () => ({
  useUserEmpresas: () => ({
    data: [
      {
        empresa_id: 'e1',
        empresa: { id: 'e1', razao_social: 'Promo Brindes SA', nome_fantasia: 'Promo', cnpj: '1' },
      },
    ],
  }),
}));
vi.mock('@/components/wrappers/CelebrationActions', () => ({
  useCelebrations: () => ({ celebrateApproval: vi.fn() }),
}));

import { AprovacoesPendentes } from '../AprovacoesPendentes';

describe('AprovacoesPendentes — confirmação de aprovação (N-133)', () => {
  it('mostra valor, fornecedor e empresa e só aprova após confirmar', async () => {
    render(<AprovacoesPendentes />);
    await userEvent.click(screen.getByRole('button', { name: /^Aprovar$/ }));

    const dialogo = screen.getByRole('dialog', { name: 'Aprovar pagamento' });
    expect(dialogo).toHaveTextContent(/R\$\s?12\.480,00/);
    expect(dialogo).toHaveTextContent('ACME LTDA');
    expect(dialogo).toHaveTextContent('Promo');
    expect(mocks.aprovar).not.toHaveBeenCalled();

    const botoes = screen.getAllByRole('button', { name: 'Aprovar' });
    await userEvent.click(botoes[botoes.length - 1]);
    expect(mocks.aprovar).toHaveBeenCalledWith('s1', expect.anything());
  });

  it('mostra o valor inteiro e o nome de quem pediu', () => {
    render(<AprovacoesPendentes />);
    expect(screen.getByText(/R\$\s?12\.480,00/)).toBeVisible();
    expect(screen.getByText('Ana Compras')).toBeVisible();
  });

  it('diz quando quem aprova não tem acesso ao nome', () => {
    mocks.nomes = [];
    render(<AprovacoesPendentes />);
    expect(screen.getByText('Nome não visível para você')).toBeVisible();
  });

  it('quem pode aprovar vê o nome, mesmo sem acesso ao cadastro da pessoa', () => {
    mocks.nomes = [];
    mocks.pediu = [['s1', 'Carla Compras']];
    render(<AprovacoesPendentes />);
    expect(screen.getByText('Carla Compras')).toBeVisible();
  });
});
