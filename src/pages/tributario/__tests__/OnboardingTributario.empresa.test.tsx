/**
 * Passo 2 do onboarding: nova busca de CNPJ descarta a empresa anterior, CNPJ
 * de empresa desativada não é recriado e o regime do CNPJá é gravado.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { regimeParaCadastro } from '../OnboardingTributario.helpers';

const mocks = vi.hoisted(() => ({
  buscar: vi.fn(),
  criar: vi.fn(),
  empresas: { data: [] as unknown[], isLoading: false, isError: false },
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useCnpjaLookup', () => ({
  useCnpjaLookup: () => ({ mutateAsync: mocks.buscar, isPending: false }),
}));
vi.mock('@/hooks/useEmpresas', () => ({
  useAllEmpresas: () => mocks.empresas,
  useCriarEmpresa: () => ({ mutateAsync: mocks.criar, isPending: false }),
}));
vi.mock('@/hooks/useCnaes', () => ({
  useResolucaoCnae: () => ({ registro: null, naoCatalogado: false, carregando: false }),
}));
vi.mock('@/components/empresas/CnaeCatalogoInfo', () => ({ CnaeCatalogoInfo: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import OnboardingTributario from '../OnboardingTributario';

const consulta = (cnpj: string) => ({
  data: {
    cnpj,
    razaoSocial: `EMPRESA ${cnpj}`,
    regimeAtual: 'simples',
    cnaePrincipal: null,
    endereco: {},
  },
  cached: false,
});

const A = { id: 'a', razao_social: 'A LTDA', cnpj: '11222333000181', ativo: true };

async function buscar(cnpj: string) {
  mocks.buscar.mockResolvedValueOnce(consulta(cnpj));
  fireEvent.change(screen.getByLabelText('CNPJ'), { target: { value: cnpj } });
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  await screen.findByText(`EMPRESA ${cnpj}`);
}

async function irParaPasso2() {
  fireEvent.click(screen.getByRole('button', { name: /Avançar/ }));
  await screen.findByText('2. Confirmar empresa');
}

const renderPagina = () =>
  render(
    <MemoryRouter>
      <OnboardingTributario />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.empresas = { data: [A], isLoading: false, isError: false };
  vi.mocked(localStorage.getItem).mockReturnValue(null);
});

describe('OnboardingTributario - empresa do passo 2', () => {
  it('nova busca não mantém a empresa da busca anterior', async () => {
    renderPagina();
    await buscar('11222333000181');
    await buscar('99888777000166');
    await irParaPasso2();
    expect(screen.getByRole('button', { name: /Avançar/ })).toBeDisabled();
  });

  it('CNPJ de empresa desativada não pode ser recriado nem selecionado', async () => {
    mocks.empresas.data = [{ ...A, ativo: false }];
    renderPagina();
    await buscar('11222333000181');
    await irParaPasso2();
    expect(screen.getByRole('button', { name: /Empresa já cadastrada/ })).toBeDisabled();
    expect(screen.getByText(/empresa desativada/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Avançar/ })).toBeDisabled();
  });

  it('não deixa criar com a lista de empresas em erro', async () => {
    mocks.empresas = { data: [], isLoading: false, isError: true };
    renderPagina();
    await buscar('99888777000166');
    await irParaPasso2();
    expect(screen.getByRole('button', { name: /Criar empresa/ })).toBeDisabled();
  });

  it('grava o regime do CNPJá na empresa criada', async () => {
    mocks.criar.mockResolvedValue({ id: 'nova' });
    renderPagina();
    await buscar('99888777000166');
    await irParaPasso2();
    fireEvent.click(screen.getByRole('button', { name: /Criar empresa/ }));
    await waitFor(() =>
      expect(mocks.criar).toHaveBeenCalledWith(
        expect.objectContaining({ regime_tributario: 'simples_nacional' })
      )
    );
  });

  it('regime ambíguo do CNPJá não é chutado', () => {
    expect(regimeParaCadastro('mei')).toBe('mei');
    expect(regimeParaCadastro('simples')).toBe('simples_nacional');
    expect(regimeParaCadastro('presumido_real')).toBeNull();
  });
});
