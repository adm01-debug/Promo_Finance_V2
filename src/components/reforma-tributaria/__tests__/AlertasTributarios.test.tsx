import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

/**
 * E-051 — a aba de alertas do Dashboard de Reforma Tributária não pode cair
 * em "Todos os prazos estão em dia!" só porque nenhuma empresa foi escolhida.
 */

const { mockUseAlertas, mockEmpresas } = vi.hoisted(() => ({
  mockUseAlertas: vi.fn(),
  mockEmpresas: { data: [] as { id: string; razao_social: string }[] },
}));

vi.mock('@/hooks/useAlertasTributarios', async (orig) => {
  const real = await orig<typeof import('@/hooks/useAlertasTributarios')>();
  return { ...real, default: mockUseAlertas, useAlertasTributarios: mockUseAlertas };
});
vi.mock('@/hooks/useEmpresas', () => ({ useAllEmpresas: () => mockEmpresas }));

const { AlertasTributarios } = await import('../AlertasTributarios');

const retorno = (over: Record<string, unknown> = {}) => ({
  alertas: [],
  isLoading: false,
  naoLidos: 0,
  criticos: 0,
  proximosVencimentos: [],
  resolverAlerta: { mutate: vi.fn() },
  gerarAlertasAutomaticos: vi.fn(),
  ...over,
});

describe('AlertasTributarios — escopo de empresa (E-051)', () => {
  beforeEach(() => {
    mockUseAlertas.mockReset();
    mockUseAlertas.mockReturnValue(retorno());
    mockEmpresas.data = [];
  });

  it('sem empresa escolhida, consulta as empresas do seletor em lista explícita', () => {
    mockEmpresas.data = [
      { id: 'emp-a', razao_social: 'A' },
      { id: 'emp-b', razao_social: 'B' },
    ];
    render(<AlertasTributarios />);
    expect(mockUseAlertas).toHaveBeenLastCalledWith(['emp-a', 'emp-b']);
  });

  it('usa a empresa do filtro do dashboard', () => {
    mockEmpresas.data = [{ id: 'emp-a', razao_social: 'A' }];
    render(<AlertasTributarios empresaId="emp-b" />);
    expect(mockUseAlertas).toHaveBeenLastCalledWith('emp-b');
  });

  it('sem nenhuma empresa, pede seleção em vez de afirmar que está tudo em dia', () => {
    render(<AlertasTributarios />);
    expect(screen.getByText('Selecione uma empresa')).toBeInTheDocument();
    expect(screen.queryByText('Todos os prazos estão em dia!')).not.toBeInTheDocument();
  });

  it('enquanto carrega, não afirma que está tudo em dia', () => {
    mockEmpresas.data = [{ id: 'emp-a', razao_social: 'A' }];
    mockUseAlertas.mockReturnValue(retorno({ isLoading: true }));
    render(<AlertasTributarios />);
    expect(screen.queryByText('Todos os prazos estão em dia!')).not.toBeInTheDocument();
  });

  it('com escopo carregado e sem alertas, mostra o estado em dia', () => {
    mockEmpresas.data = [{ id: 'emp-a', razao_social: 'A' }];
    render(<AlertasTributarios />);
    expect(screen.getByText('Todos os prazos estão em dia!')).toBeInTheDocument();
  });
});
