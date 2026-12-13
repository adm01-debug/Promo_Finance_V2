import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ElisaoFiscalTab } from '../ElisaoFiscalTab';

const { mockExportToPDF, mockRpc } = vi.hoisted(() => ({
  mockExportToPDF: vi.fn(),
  mockRpc: vi.fn(),
}));

const linhas: Record<string, unknown[]> = {
  elisao_simulacoes: [],
  elisao_tarefas_acionaveis: [],
  elisao_creditos_auditoria: [
    {
      id: 'log-1',
      nota_fiscal_id: 'nf-1',
      created_at: '2026-11-26T10:00:00Z',
      ncm: '8517.62.00',
      elisao_regras_creditos: { tipo_credito: 'CBS' },
      metodologia_applied: 'Creditamento integral',
      valor_credito_calculado: 1500,
      status_validacao: 'elegivel',
    },
  ],
};

vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: {
    from: (tabela: string) => {
      const resultado = { data: linhas[tabela] ?? [], error: null };
      const builder: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'order']) {
        builder[m] = () => builder;
      }
      builder.then = (resolve: (v: unknown) => unknown) => Promise.resolve(resultado).then(resolve);
      return builder;
    },
    rpc: mockRpc,
  },
}));
vi.mock('@/lib/export-utils', () => ({ exportToPDF: mockExportToPDF }));
vi.mock('../ElisaoStatCards', () => ({
  ElisaoStatCards: () => null,
}));
vi.mock('../NovaSimulacaoElisaoDialog', () => ({
  NovaSimulacaoElisaoDialog: () => null,
}));
vi.mock('../SimuladorTab', () => ({ SimuladorTab: () => null }));

const renderTab = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ElisaoFiscalTab empresaId="emp-1" />
    </QueryClientProvider>
  );
};

describe('ElisaoFiscalTab - laudo de elegibilidade em PDF', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: [], error: null });
  });

  it('exporta o laudo com os logs de auditoria', async () => {
    renderTab();
    await userEvent.click(screen.getByRole('tab', { name: /cr\u00e9ditos/i }));

    const botao = await screen.findByRole('button', { name: /exportar laudo/i });
    await waitFor(() => expect(botao).toBeEnabled());
    await userEvent.click(botao);

    expect(mockExportToPDF).toHaveBeenCalledTimes(1);
    const [dados, colunas, titulo] = mockExportToPDF.mock.calls[0];
    expect(dados).toHaveLength(1);
    expect(dados[0].nota_fiscal_id).toBe('nf-1');
    expect(colunas.map((c: { header: string }) => c.header)).toContain('Metodologia');
    expect(String(titulo)).toContain('Laudo');
  });

  it('sem logs de auditoria o bot\u00e3o fica indispon\u00edvel', async () => {
    linhas.elisao_creditos_auditoria = [];
    renderTab();
    await userEvent.click(screen.getByRole('tab', { name: /cr\u00e9ditos/i }));

    const botao = await screen.findByRole('button', { name: /exportar laudo/i });
    expect(botao).toBeDisabled();
  });
});
