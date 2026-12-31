/**
 * Falha ao carregar catálogo não vira "nenhuma rejeição" e quem não tem o papel
 * da RLS não vê histórico vazio nem botão de escrita.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  role: { atual: 'financeiro' },
  catalogos: {} as Record<string, unknown>,
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ role: mocks.role.atual }) }));
vi.mock('@/hooks/useCatalogosFiscais', () => ({ useCatalogosFiscais: () => mocks.catalogos }));
vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: 'e1' }),
}));
vi.mock('@/hooks/useOverlayRejeicoesAuditoria', () => ({
  useOverlayRejeicoesAuditoria: () => ({ data: [], isLoading: false, isError: false }),
  useRegistrarRejeicoesOverlay: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useResolverRejeicaoOverlay: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/components/layout/PageHeader', () => ({
  PageHeader: () => null,
  PageBackground: () => null,
}));

import AuditoriaOverlay from '../AuditoriaOverlay';

beforeEach(() => {
  mocks.role.atual = 'financeiro';
  mocks.catalogos = { data: undefined, isLoading: false, isError: false, refetch: vi.fn() };
});

describe('AuditoriaOverlay', () => {
  it('erro nos catálogos mostra erro, não a mensagem de sucesso', () => {
    mocks.catalogos = { ...mocks.catalogos, isError: true, error: new Error('falhou') };
    render(<AuditoriaOverlay />);
    expect(screen.getByText('Não foi possível analisar os catálogos fiscais')).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum registro rejeitado/)).not.toBeInTheDocument();
  });

  it('financeiro vê o botão de registrar e o histórico', () => {
    render(<AuditoriaOverlay />);
    expect(screen.getByRole('button', { name: /Registrar na auditoria/ })).toBeInTheDocument();
    expect(screen.getByText(/Nenhuma rejeição registrada/)).toBeInTheDocument();
  });

  it('visualizador não vê histórico vazio nem botão de registrar', () => {
    mocks.role.atual = 'visualizador';
    render(<AuditoriaOverlay />);
    expect(screen.queryByRole('button', { name: /Registrar na auditoria/ })).toBeNull();
    expect(screen.queryByText(/Nenhuma rejeição registrada/)).not.toBeInTheDocument();
    expect(screen.getByText(/apenas para administradores e financeiro/)).toBeInTheDocument();
  });
});
