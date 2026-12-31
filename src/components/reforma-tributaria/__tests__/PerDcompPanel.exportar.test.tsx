import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const pedidos = [
  {
    id: 'a1',
    empresa_id: 'emp-1',
    tipo: 'per',
    tipo_credito_origem: 'saldo_negativo',
    tributo_origem: 'irpj',
    competencia_origem: '01/2026',
    valor_original: 5000,
    creditos_ids: [],
    status: 'rascunho',
    created_at: '2026-01-10T00:00:00Z',
  },
];

vi.mock('@/hooks/usePerDcomp', () => ({
  default: () => ({
    pedidos,
    estatisticas: {
      totalPedidos: 1,
      valorTotal: 5000,
      pedidosPendentes: 1,
      creditosDisponiveis: 0,
      totalPer: 1,
      totalDcomp: 0,
      valorCompensado: 0,
    },
    criarPedido: { mutate: vi.fn(), isPending: false },
    transmitirPedido: { mutate: vi.fn(), isPending: false },
    cancelarPedido: { mutate: vi.fn(), isPending: false },
    TRIBUTOS_VALIDOS: [],
    TIPOS_CREDITO_ORIGEM: [],
  }),
  TRANSMISSAO_PER_DCOMP_INDISPONIVEL: 'A transmissão de PER/DCOMP não está configurada.',
}));

vi.mock('@/hooks/useCreditosTributarios', () => ({
  useCreditosTributarios: () => ({ creditos: [] }),
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useAllEmpresas: () => ({
    data: [{ id: 'emp-1', razao_social: 'Promo Brindes', cnpj: '12.345.678/0001-95' }],
  }),
}));

vi.mock('../per-dcomp/PerDcompStats', () => ({ PerDcompStats: () => null }));
vi.mock('../per-dcomp/PerDcompFormDialog', () => ({ PerDcompFormDialog: () => null }));
vi.mock('../per-dcomp/PerDcompTable', () => ({ PerDcompTable: () => null }));

import { PerDcompPanel } from '../PerDcompPanel';

describe('PerDcompPanel — exportar rascunhos', () => {
  const criados: Blob[] = [];
  let nomeBaixado: string | null;

  beforeEach(() => {
    criados.length = 0;
    nomeBaixado = null;
    Object.defineProperty(URL, 'createObjectURL', {
      writable: true,
      value: (blob: Blob) => {
        criados.push(blob);
        return 'blob:fake';
      },
    });
    Object.defineProperty(URL, 'revokeObjectURL', { writable: true, value: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      nomeBaixado = this.download;
    });
  });

  it('o botão gera o arquivo com o CNPJ e o pedido em rascunho', async () => {
    render(<PerDcompPanel empresaId="emp-1" />);

    const botao = await screen.findByRole('button', { name: /Exportar rascunhos/i });
    await waitFor(() => expect(botao).toBeEnabled());
    fireEvent.click(botao);

    await waitFor(() => expect(criados).toHaveLength(1));
    expect(nomeBaixado).toMatch(/^PERDCOMP_12345678000195_\d{8}\.txt$/);

    const texto = await criados[0].text();
    expect(texto).toContain('0000|12345678000195|PERDCOMP');
    expect(texto).toContain('1000|1|0001|202601|000000000500000|01');
  });
});
