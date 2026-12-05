/**
 * E-106 — vínculo ativo com empresa oculta pela RLS.
 *
 * A policy de `empresas` só libera admin/financeiro/operacional; o
 * visualizador enxerga o próprio vínculo em `user_empresas` mas não a
 * empresa do join, então `useUserEmpresas` devolve []. Comparar só com a
 * lista enriquecida jogava esse usuário ativo na tela "nenhuma empresa
 * vinculada" (o E2E de RBAC negativo parou de passar por isso).
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const vinculos = vi.hoisted(() => ({ lista: [] as unknown[] }));
const temVinculo = vi.hoisted(() => ({ valor: false }));

vi.mock('@/hooks/useUserEmpresas', () => ({
  useUserEmpresas: () => ({
    data: vinculos.lista,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useTemVinculoAtivo: () => ({ data: temVinculo.valor }),
}));
vi.mock('../EmpresaSelectionGate', () => ({
  EmpresaSelectionGate: () => <p>selecao de empresa</p>,
}));
vi.mock('@/contexts/EmpresaScopeContext', () => ({
  EmpresaScopeProvider: ({ children }: { children: unknown }) => children,
}));

import { EmpresaGuard } from '../EmpresaGuard';

function renderGuard() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <EmpresaGuard>
        <p>app liberado</p>
      </EmpresaGuard>
    </QueryClientProvider>
  );
}

describe('EmpresaGuard — vínculo ativo', () => {
  it('libera o app quando o vínculo existe mas a empresa está oculta pela RLS', () => {
    vinculos.lista = [];
    temVinculo.valor = true;
    renderGuard();

    expect(screen.getByText('app liberado')).toBeInTheDocument();
    expect(screen.queryByText('selecao de empresa')).not.toBeInTheDocument();
  });

  it('mostra a seleção quando não há vínculo ativo', () => {
    vinculos.lista = [];
    temVinculo.valor = false;
    renderGuard();

    expect(screen.getByText('selecao de empresa')).toBeInTheDocument();
  });

});
