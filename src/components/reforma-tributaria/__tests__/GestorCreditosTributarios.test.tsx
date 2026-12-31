import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GestorCreditosTributarios } from '../GestorCreditosTributarios';

const { mockUseCreditos, mockEmpresas, mockExportCSV, mockToastError } = vi.hoisted(() => ({
  mockUseCreditos: vi.fn(),
  mockExportCSV: vi.fn(),
  mockToastError: vi.fn(),
  // Lista viva: o mock de `useAllEmpresas` devolve este objeto, então cada teste
  // pode trocar as empresas sem remontar o módulo.
  mockEmpresas: { data: [] as { id: string; nome: string }[] },
}));

vi.mock('@/hooks/useEmpresaEmUso', () => ({
  useEmpresaEmUso: () => ({
    empresa: mockEmpresas.data[0] ?? null,
    opcoes: [],
    temEscolha: false,
  }),
}));
vi.mock('@/hooks/useCreditosTributarios', () => ({
  useCreditosTributarios: mockUseCreditos,
}));
vi.mock('@/hooks/useEmpresas', () => ({
  useAllEmpresas: () => mockEmpresas,
}));
vi.mock('../NaoCumulatividadeInfoCard', () => ({
  NaoCumulatividadeInfoCard: () => null,
}));
vi.mock('@/lib/export-utils', () => ({ exportToCSV: mockExportCSV }));
vi.mock('sonner', () => ({ toast: { error: mockToastError, success: vi.fn() } }));
// O diálogo de crédito manual usa um hook próprio; aqui ele não é o assunto do
// teste e montar um segundo consumo do hook mascararia a asserção das linhas.
vi.mock('../CreditoManualDialog', () => ({
  CreditoManualDialog: () => null,
}));

const credito = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  empresa_id: 'emp-1',
  tipo_tributo: 'CBS',
  valor_credito: 1000,
  valor_utilizado: 0,
  saldo_disponivel: 0,
  data_origem: '2026-07-22',
  competencia_origem: '2026-07',
  status: 'disponivel',
  origem: 'estimado',
  efeito_tributario: false,
  ano_fato_gerador: 2026,
  documento_tipo: 'nfe',
  documento_numero: '123',
  fornecedor_nome: 'Fornecedor XZ',
  ...over,
});

// O Gestor monta o CreditoManualDialog mesmo fechado, e o dialog le
// `criarCredito` do hook: sem o stub ele quebra o render da tela inteira.
const criarCredito = { mutate: vi.fn(), isPending: false };

const monta = (lista: Record<string, unknown>[]) =>
  mockUseCreditos.mockReturnValue({ creditos: lista, isLoading: false, criarCredito });

describe('GestorCreditosTributarios - coluna Disponível (etapa 48/88)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEmpresas.data = [{ id: 'emp-1', nome: 'Empresa' }];
  });

  it('crédito informativo não exibe saldo disponível na linha', () => {
    // Antes a coluna fazia valor_credito - valor_utilizado para toda linha:
    // um crédito de 2026 (informativo) aparecia como R$ 1.000 disponível,
    // valor que o usuário não pode apropriar.
    monta([credito()]);
    render(<GestorCreditosTributarios />);
    const linhas = screen
      .getAllByText('Fornecedor XZ')
      .map((el) => el.closest('tr') as HTMLElement);
    // Coluna 7 (índice 6) é Disponível: Valor Total continua exibindo 1.000.
    for (const linha of linhas) {
      const tds = linha.querySelectorAll('td');
      const disponivel = tds[tds.length - 3];
      expect(disponivel.textContent).toBe('-');
    }
  });

  it('crédito apropriável exibe o saldo na linha', () => {
    monta([credito({ origem: 'xml_destacado', efeito_tributario: true, ano_fato_gerador: 2027 })]);
    render(<GestorCreditosTributarios />);
    const linhas = screen
      .getAllByText('Fornecedor XZ')
      .map((el) => el.closest('tr') as HTMLElement);
    expect(
      linhas.some((l) => {
        const tds = l.querySelectorAll('td');
        return tds[tds.length - 3]?.textContent?.includes('1.000');
      })
    ).toBe(true);
  });

  it('busca os créditos da empresa informada pelo painel, não da primeira da lista', () => {
    // A aba abria sempre em `empresas[0]` (ordem por razão social): o PDF gerado
    // para a Beta mandava o leitor para uma aba com os documentos da Alfa.
    mockEmpresas.data = [
      { id: 'emp-alfa', nome: 'Alfa' },
      { id: 'emp-beta', nome: 'Beta' },
    ];
    monta([credito()]);
    render(<GestorCreditosTributarios empresaId="emp-beta" />);

    expect(mockUseCreditos).toHaveBeenCalledWith('emp-beta');
  });

  it('sem empresa informada continua usando a primeira da lista', () => {
    mockEmpresas.data = [
      { id: 'emp-alfa', nome: 'Alfa' },
      { id: 'emp-beta', nome: 'Beta' },
    ];
    monta([credito()]);
    render(<GestorCreditosTributarios />);

    expect(mockUseCreditos).toHaveBeenCalledWith('emp-alfa');
  });

  it('Exportar gera CSV dos créditos filtrados', async () => {
    monta([credito()]);
    render(<GestorCreditosTributarios />);

    await userEvent.click(screen.getByRole('button', { name: /exportar/i }));

    expect(mockExportCSV).toHaveBeenCalledTimes(1);
    const [linhas, colunas, nomeArquivo] = mockExportCSV.mock.calls[0];
    expect(linhas).toHaveLength(1);
    expect(linhas[0].id).toBe('c1');
    expect(colunas.map((c: { header: string }) => c.header)).toContain('Valor Total');
    expect(String(nomeArquivo)).toContain('creditos-tributarios');
  });

  it('Exportar sem créditos não gera arquivo e avisa', async () => {
    monta([]);
    render(<GestorCreditosTributarios />);

    await userEvent.click(screen.getByRole('button', { name: /exportar/i }));

    expect(mockExportCSV).not.toHaveBeenCalled();
    expect(mockToastError).toHaveBeenCalled();
  });
});
