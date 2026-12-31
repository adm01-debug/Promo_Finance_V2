import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { mockEmUso, mockUseAsaas } = vi.hoisted(() => ({
  mockEmUso: vi.fn(),
  mockUseAsaas: vi.fn(),
}));
vi.mock('@/hooks/useEmpresaEmUso', () => ({ useEmpresaEmUso: () => mockEmUso() }));
vi.mock('@/components/empresa/EscolhaDaEmpresa', () => ({
  EscolhaDaEmpresa: () => <p>seletor-de-empresa</p>,
}));
vi.mock('@/hooks/useAsaas', () => ({
  useAsaas: (id: string) => mockUseAsaas(id),
  useAsaasAuditTrail: () => ({ logs: [], isLoading: false }),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: true }) }));

import Asaas from '../Asaas';

describe('Asaas — empresa das cobranças', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sem escolha, pede a empresa e não consulta nenhuma', () => {
    mockEmUso.mockReturnValue({
      empresa: null,
      opcoes: [{ id: 'b', nome: 'Brasil Marcas', cnpj: '2' }],
      isLoading: false,
    });
    render(
      <MemoryRouter>
        <Asaas />
      </MemoryRouter>
    );
    expect(screen.getByText('Escolha a empresa')).toBeInTheDocument();
    expect(screen.getByText('seletor-de-empresa')).toBeInTheDocument();
    expect(mockUseAsaas).not.toHaveBeenCalled();
  });
});
