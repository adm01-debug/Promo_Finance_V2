/**
 * Testes: aba "Histórico de operações" da página ICMS-ST/DIFAL.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const { mockUseAuth, mockUseOperacoes } = vi.hoisted(() => ({
  mockUseAuth: vi.fn(),
  mockUseOperacoes: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: mockUseAuth }));
vi.mock('@/hooks/useOperacoesIcms', () => ({ useOperacoesIcms: mockUseOperacoes }));

import { OperacoesIcmsHistorico } from '../OperacoesIcmsHistorico';

const linha = {
  id: 'op-1',
  data_operacao: '2026-03-10',
  uf_origem: 'SP',
  uf_destino: 'RJ',
  ncm: '49019900',
  cfop: '6102',
  valor_operacao: 1000,
  icms_operacao_propria: 120,
  icms_st: 30,
  difal: 10,
  fcp: 2,
  valor_total_icms: 162,
};

describe('OperacoesIcmsHistorico', () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({ currentEmpresaId: 'emp-1' });
    mockUseOperacoes.mockReset();
  });

  it('pede para selecionar empresa quando não há empresa', () => {
    mockUseAuth.mockReturnValue({ currentEmpresaId: null });
    mockUseOperacoes.mockReturnValue({ data: undefined, isLoading: false, isError: false });
    render(<OperacoesIcmsHistorico />);
    expect(screen.getByText('Selecione uma empresa para ver o histórico.')).toBeInTheDocument();
  });

  it('mostra carregamento', () => {
    mockUseOperacoes.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    render(<OperacoesIcmsHistorico />);
    expect(screen.getByTestId('icms-hist-loading')).toBeInTheDocument();
  });

  it('mostra erro', () => {
    mockUseOperacoes.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('falhou'),
    });
    render(<OperacoesIcmsHistorico />);
    expect(screen.getByText(/Não foi possível carregar o histórico/)).toBeInTheDocument();
    expect(screen.getByText(/falhou/)).toBeInTheDocument();
  });

  it('mostra estado vazio', () => {
    mockUseOperacoes.mockReturnValue({
      data: { linhas: [], total: 0 },
      isLoading: false,
      isError: false,
    });
    render(<OperacoesIcmsHistorico />);
    expect(
      screen.getByText('Nenhuma operação encontrada para os filtros informados.')
    ).toBeInTheDocument();
  });

  it('lista operações com data e moeda em PT-BR', () => {
    mockUseOperacoes.mockReturnValue({
      data: { linhas: [linha], total: 1 },
      isLoading: false,
      isError: false,
    });
    render(<OperacoesIcmsHistorico />);
    expect(screen.getByText('10/03/2026')).toBeInTheDocument();
    expect(screen.getByText('SP → RJ')).toBeInTheDocument();
    expect(screen.getByText('49019900')).toBeInTheDocument();
    expect(screen.getByText('6102')).toBeInTheDocument();
    expect(screen.getByText(/1\.000,00/)).toBeInTheDocument();
    expect(mockUseOperacoes).toHaveBeenCalledWith('emp-1', { ordem: 'desc' }, 1, 20);
  });
});
