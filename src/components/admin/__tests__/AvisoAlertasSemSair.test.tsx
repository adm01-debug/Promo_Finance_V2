import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { mockAuth, mockSituacao, mockTestar } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockSituacao: vi.fn(),
  mockTestar: vi.fn(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mockAuth() }));
vi.mock('@/hooks/useAvisosExternos', () => ({
  useAvisosExternos: () => mockSituacao(),
  useTestarAvisoExterno: () => mockTestar(),
}));

import { AvisoAlertasSemSair } from '../AvisoAlertasSemSair';

const parado = {
  saindo: false,
  sem_sair_desde: '2026-12-14T13:00:00+00:00',
  tentativas: 1311,
  ultimo_que_saiu: '2026-12-14T12:00:00+00:00',
};

describe('AvisoAlertasSemSair', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockReturnValue({ isAdmin: true });
    mockSituacao.mockReturnValue({ data: parado });
    mockTestar.mockReturnValue({ mutate: vi.fn(), isPending: false });
  });

  it('diz desde quando, quantos e o que fazer', () => {
    render(<AvisoAlertasSemSair />);
    expect(screen.getByText('Os avisos de falha não estão saindo do sistema')).toBeInTheDocument();
    expect(
      screen.getByText(/Desde 14\/12\/2026, 1\.311 avisos foram recusados/)
    ).toBeInTheDocument();
  });

  it('testa agora, e não deixa clicar duas vezes', async () => {
    const mutate = vi.fn();
    mockTestar.mockReturnValue({ mutate, isPending: false });
    const { rerender } = render(<AvisoAlertasSemSair />);
    await userEvent.click(screen.getByRole('button', { name: 'Testar agora' }));
    expect(mutate).toHaveBeenCalledTimes(1);
    mockTestar.mockReturnValue({ mutate, isPending: true });
    rerender(<AvisoAlertasSemSair />);
    expect(screen.getByRole('button', { name: 'Testando...' })).toBeDisabled();
  });

  it.each([
    ['os avisos estão saindo', { isAdmin: true }, { data: { ...parado, saindo: true } }],
    ['ainda carregando, ou a consulta falhou', { isAdmin: true }, { data: undefined }],
    ['não é administrador', { isAdmin: false }, { data: parado }],
  ])('não aparece quando %s', (_nome, auth, situacao) => {
    mockAuth.mockReturnValue(auth);
    mockSituacao.mockReturnValue(situacao);
    const { container } = render(<AvisoAlertasSemSair />);
    expect(container).toBeEmptyDOMElement();
  });
});
