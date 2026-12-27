/**
 * O botão "Exportar operações" existia na UI sem `onClick` — clicar não gerava
 * arquivo nenhum. Aqui travamos que o CSV recebe exatamente a lista filtrada
 * pela busca (e não as 50 linhas que a tabela recorta na tela).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockCSV = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/useEmpresaEmUso', () => ({
  useEmpresaEmUso: () => ({ empresa: { id: 'emp-1' }, opcoes: [], temEscolha: false }),
}));
vi.mock('@/lib/export-utils', () => ({ exportToCSV: mockCSV }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useEmpresas', () => ({ useAllEmpresas: () => ({ data: [{ id: 'emp-1' }] }) }));

const operacoes = vi.hoisted(() => ({
  atual: [
    {
      id: 'op-1',
      empresa_id: 'emp-1',
      tipo_operacao: 'venda',
      documento_tipo: 'nf',
      documento_numero: '1001',
      nome_contraparte: 'ACME LTDA',
      data_operacao: '2026-12-01',
      valor_operacao: 1500,
      cbs_valor: 13.5,
      ibs_valor: 1.5,
      status: 'processado',
    },
    {
      id: 'op-2',
      empresa_id: 'emp-1',
      tipo_operacao: 'compra',
      documento_tipo: 'nf',
      documento_numero: '2002',
      nome_contraparte: 'BETA SA',
      data_operacao: '2026-12-02',
      valor_operacao: 800,
      cbs_valor: 7.2,
      ibs_valor: 0.8,
      status: 'processado',
    },
  ],
}));

vi.mock('@/hooks/useOperacoesTributaveis', () => ({
  useOperacoesTributaveis: () => ({ operacoes: operacoes.atual }),
}));

import { OperacoesLista } from '../OperacoesLista';

describe('OperacoesLista — exportar operações', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    operacoes.atual = operacoes.atual.slice(0, 2);
  });

  it('exporta a lista ao clicar no botão', async () => {
    const user = userEvent.setup();
    render(<OperacoesLista />);

    await user.click(screen.getByLabelText('Exportar operações'));

    expect(mockCSV).toHaveBeenCalledTimes(1);
    const [dados, colunas, nome] = mockCSV.mock.calls[0];
    expect(dados).toHaveLength(2);
    expect(colunas.map((c: { header: string }) => c.header)).toContain('CBS');
    expect(nome).toBe('operacoes-tributaveis-emp-1');
  });

  it('exporta só o que sobrou da busca', async () => {
    const user = userEvent.setup();
    render(<OperacoesLista />);

    await user.type(screen.getByPlaceholderText('Buscar...'), 'BETA');
    await user.click(screen.getByLabelText('Exportar operações'));

    const [dados] = mockCSV.mock.calls[0];
    expect(dados).toHaveLength(1);
    expect(dados[0].nome_contraparte).toBe('BETA SA');
  });

  it('não gera arquivo quando não há operações', async () => {
    operacoes.atual = [];
    const user = userEvent.setup();
    render(<OperacoesLista />);

    await user.click(screen.getByLabelText('Exportar operações'));

    expect(mockCSV).not.toHaveBeenCalled();
  });
});
