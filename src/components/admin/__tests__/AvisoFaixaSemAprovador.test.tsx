import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { PapelAlcadaPagamento } from '@/hooks/usePapeisAlcadaPagamento';

const { mockAuth, mockPapeis } = vi.hoisted(() => ({ mockAuth: vi.fn(), mockPapeis: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => mockAuth() }));
vi.mock('@/hooks/usePapeisAlcadaPagamento', () => ({
  usePapeisAlcadaPagamento: () => mockPapeis(),
}));

import { AvisoFaixaSemAprovador, faixaSemAprovador } from '../AvisoFaixaSemAprovador';

const papel = (p: PapelAlcadaPagamento['papel'], email: string, ativo = true) =>
  ({
    id: email,
    user_id: email,
    papel: p,
    ativo,
    created_at: '',
    profile: { email, full_name: null },
  }) as PapelAlcadaPagamento;
const analista = papel('analista_financeiro', 'ana@empresa.com');
const diretora = papel('diretora_financeira', 'dir@empresa.com');
const teste = papel('analista_financeiro', 'teste.analista@finance.teste.invalid');

describe('faixaSemAprovador', () => {
  it('sem ninguém, ou só com usuário de teste: nada é aprovado', () => {
    expect(faixaSemAprovador([])).toMatch(/^Nenhum pagamento será aprovado/);
    expect(faixaSemAprovador([teste])).toMatch(/^Nenhum pagamento será aprovado/);
  });

  it('só o analista: acima de R$ 5.000 ninguém aprova', () => {
    expect(faixaSemAprovador([analista])).toMatch(/^Nenhum pagamento acima de R\$ 5\.000/);
    expect(faixaSemAprovador([analista, { ...diretora, ativo: false }])).toMatch(/acima de/);
  });

  it('com a Diretora, as duas faixas têm quem aprove', () => {
    expect(faixaSemAprovador([diretora])).toBeNull();
  });
});

describe('AvisoFaixaSemAprovador', () => {
  beforeEach(() => vi.clearAllMocks());
  const abrir = () =>
    render(
      <MemoryRouter>
        <AvisoFaixaSemAprovador comLink />
      </MemoryRouter>
    );

  it('avisa o administrador e leva à tela da alçada', () => {
    mockAuth.mockReturnValue({ isAdmin: true });
    mockPapeis.mockReturnValue({ data: [analista] });
    abrir();
    expect(screen.getByText(/acima de R\$ 5\.000/)).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/admin/alcada-pagamento');
  });

  it('quem não é administrador não vê nem consulta', () => {
    mockAuth.mockReturnValue({ isAdmin: false });
    abrir();
    expect(mockPapeis).not.toHaveBeenCalled();
  });

  it('enquanto carrega ou se a consulta falha, não afirma nada', () => {
    mockAuth.mockReturnValue({ isAdmin: true });
    mockPapeis.mockReturnValue({ data: undefined });
    abrir();
    expect(screen.queryByText(/Falta quem aprove/)).not.toBeInTheDocument();
  });
});
