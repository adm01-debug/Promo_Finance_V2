import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { mockEmUso } = vi.hoisted(() => ({ mockEmUso: vi.fn() }));
vi.mock('@/hooks/useEmpresaEmUso', () => ({ useEmpresaEmUso: () => mockEmUso() }));
vi.mock('@/components/empresa/EscolhaDaEmpresa', () => ({
  EscolhaDaEmpresa: () => <p>seletor-de-empresa</p>,
}));
vi.mock('@/components/pix-hub/PixDashboardRealtime', () => ({ PixDashboardRealtime: () => null }));
vi.mock('@/components/pix-hub/PixTemplates', () => ({ PixTemplates: () => null }));
vi.mock('@/components/pix-hub/AprovacaoRapidaMobile', () => ({
  AprovacaoRapidaMobile: () => null,
}));
vi.mock('@/components/pix-hub/PixRecebimento', () => ({ PixRecebimento: () => null }));
vi.mock('@/components/asaas/NovaCobrancaDialog', () => ({
  NovaCobrancaDialog: ({ empresaId }: { empresaId?: string }) => (
    <p>cobrança de {empresaId ?? 'ninguém'}</p>
  ),
}));

import PixHub from '../PixHub';

const abrir = () =>
  render(
    <MemoryRouter>
      <PixHub />
    </MemoryRouter>
  );

describe('Central PIX — empresa que recebe', () => {
  beforeEach(() => vi.clearAllMocks());

  it('a cobrança sai pela empresa escolhida, visível na tela', () => {
    mockEmUso.mockReturnValue({ empresa: { id: 'p', nome: 'Matriz', cnpj: '1' } });
    abrir();
    expect(screen.getByText('cobrança de p')).toBeInTheDocument();
    expect(screen.getByText('seletor-de-empresa')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Receber via PIX/ })).toBeEnabled();
  });

  it('sem empresa escolhida, não deixa receber', () => {
    mockEmUso.mockReturnValue({ empresa: null });
    abrir();
    expect(screen.getByRole('button', { name: /Receber via PIX/ })).toBeDisabled();
  });
});
