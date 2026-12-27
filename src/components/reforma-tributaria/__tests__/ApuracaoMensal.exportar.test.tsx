import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApuracaoMensal } from '../ApuracaoMensal';
import type { ApuracaoTributaria } from '@/hooks/useApuracoesTributarias';

const { mockUseApuracoes, mockExportCSV, mockEmpresas } = vi.hoisted(() => ({
  mockUseApuracoes: vi.fn(),
  mockExportCSV: vi.fn(),
  mockEmpresas: { data: [{ id: 'emp-1', nome: 'Empresa' }] },
}));

vi.mock('@/hooks/useEmpresaEmUso', () => ({
  useEmpresaEmUso: () => ({
    empresa: mockEmpresas.data[0] ?? null,
    opcoes: [],
    temEscolha: false,
  }),
}));
vi.mock('@/hooks/useApuracoesTributarias', () => ({
  useApuracoesTributarias: mockUseApuracoes,
}));
vi.mock('@/hooks/useEmpresas', () => ({ useAllEmpresas: () => mockEmpresas }));
vi.mock('@/lib/export-utils', () => ({ exportToCSV: mockExportCSV }));
vi.mock('../ApuracaoMensalKPICards', () => ({ ApuracaoMensalKPICards: () => null }));
vi.mock('../apuracao/ApuracaoDetalheCard', () => ({ ApuracaoDetalheCard: () => null }));

const mutation = () => ({ isPending: false, mutate: vi.fn(), mutateAsync: vi.fn() });

const apuracao = (over: Partial<ApuracaoTributaria> = {}): ApuracaoTributaria => ({
  id: 'ap-1',
  empresa_id: 'emp-1',
  competencia: '2026-03',
  ano: new Date().getFullYear(),
  mes: 3,
  cbs_debitos: 0,
  cbs_creditos: 0,
  cbs_saldo_anterior: 0,
  cbs_a_pagar: 100,
  cbs_a_compensar: 0,
  ibs_debitos: 0,
  ibs_creditos: 0,
  ibs_saldo_anterior: 0,
  ibs_a_pagar: 200,
  ibs_a_compensar: 0,
  is_debitos: 0,
  is_creditos: 0,
  is_a_pagar: 0,
  icms_residual: 10,
  iss_residual: 20,
  pis_residual: 30,
  cofins_residual: 40,
  total_tributos_novos: 300,
  total_tributos_residuais: 100,
  total_geral: 400,
  status: 'calculado',
  created_at: '2026-03-01T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
  ...over,
});

const monta = (lista: ApuracaoTributaria[]) =>
  mockUseApuracoes.mockReturnValue({
    apuracoes: lista,
    isLoading: false,
    criarApuracao: mutation(),
    calcularApuracao: mutation(),
    transmitirApuracao: mutation(),
  });

describe('ApuracaoMensal - download da apuracao', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEmpresas.data = [{ id: 'emp-1', nome: 'Empresa' }];
  });

  it('baixa o CSV da apuracao da linha', async () => {
    monta([apuracao({ mes: 3 })]);
    render(<ApuracaoMensal />);

    await userEvent.click(screen.getByRole('button', { name: /baixar apura/i }));

    expect(mockExportCSV).toHaveBeenCalledTimes(1);
    const [linhas, colunas, nomeArquivo] = mockExportCSV.mock.calls[0];
    expect(linhas).toHaveLength(1);
    expect(linhas[0].id).toBe('ap-1');
    expect(colunas.map((c: { header: string }) => c.header)).toContain('Total');
    expect(String(nomeArquivo)).toContain('apuracao-');
  });

  it('sem apuracoes nao oferece download', () => {
    monta([]);
    render(<ApuracaoMensal />);

    expect(screen.queryByRole('button', { name: /baixar apura/i })).toBeNull();
  });
});

// E007 do plano de 200 etapas: o hook sempre lanca "Transmissao indisponivel",
// entao o botao ficava clicavel para falhar sempre. Mesmo padrao do PER/DCOMP:
// botao desabilitado com o motivo no rotulo e no tooltip.
describe('ApuracaoMensal - transmissao desabilitada (E007)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEmpresas.data = [{ id: 'emp-1', nome: 'Empresa' }];
  });

  it('botao Transmitir fica desabilitado com o motivo', () => {
    monta([apuracao({ mes: 3, status: 'calculado' })]);
    render(<ApuracaoMensal />);

    const botao = screen.getByRole('button', { name: /transmiss[aã]o indispon[ií]vel/i });
    expect(botao).toBeDisabled();
    expect(botao).toHaveAttribute('title', 'Transmissão indisponível no sistema');
  });

  it('nao chama transmitirApuracao ao clicar no botao desabilitado', async () => {
    const transmitir = mutation();
    mockUseApuracoes.mockReturnValue({
      apuracoes: [apuracao({ mes: 3, status: 'calculado' })],
      isLoading: false,
      criarApuracao: mutation(),
      calcularApuracao: mutation(),
      transmitirApuracao: transmitir,
    });
    render(<ApuracaoMensal />);

    await userEvent.click(screen.getByRole('button', { name: /transmiss[aã]o indispon[ií]vel/i }));

    expect(transmitir.mutate).not.toHaveBeenCalled();
  });
});
