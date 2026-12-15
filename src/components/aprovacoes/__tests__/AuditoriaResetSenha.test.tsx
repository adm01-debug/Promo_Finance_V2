import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({ listar: vi.fn() }));

vi.mock('@/lib/seguranca/tokens-conta-api', () => ({
  listarAuditoriaResetSenha: mocks.listar,
}));

import { AuditoriaResetSenha } from '../AuditoriaResetSenha';

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AuditoriaResetSenha />
    </QueryClientProvider>
  );
}

const futuro = () => new Date(Date.now() + 3_600_000).toISOString();
const passado = () => new Date(Date.now() - 3_600_000).toISOString();

describe('AuditoriaResetSenha', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lista emissão, situação e só o final do hash', async () => {
    mocks.listar.mockResolvedValue([
      {
        id: '1',
        user_email: 'ana@promo.com',
        token_final: 'a1b2c3',
        emitido_em: passado(),
        expira_em: futuro(),
        usado_em: null,
        ip_origem: null,
      },
      {
        id: '2',
        user_email: 'beto@promo.com',
        token_final: 'ffeedd',
        emitido_em: passado(),
        expira_em: futuro(),
        usado_em: passado(),
        ip_origem: '10.0.0.1',
      },
      {
        id: '3',
        user_email: 'caio@promo.com',
        token_final: '112233',
        emitido_em: passado(),
        expira_em: passado(),
        usado_em: null,
        ip_origem: null,
      },
    ]);
    renderizar();

    expect(await screen.findByText('ana@promo.com')).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();
    expect(screen.getByText('Usado / invalidado')).toBeInTheDocument();
    expect(screen.getByText('Expirado')).toBeInTheDocument();
    expect(screen.getByText('10.0.0.1')).toBeInTheDocument();
    expect(screen.getByText('…a1b2c3')).toBeInTheDocument();
  });

  it('estado vazio', async () => {
    mocks.listar.mockResolvedValue([]);
    renderizar();
    expect(await screen.findByText('Nenhum reset de senha registrado ainda.')).toBeInTheDocument();
  });

  it('estado de erro', async () => {
    mocks.listar.mockRejectedValue(new Error('acesso_negado'));
    renderizar();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar a auditoria de resets.'
    );
  });
});
