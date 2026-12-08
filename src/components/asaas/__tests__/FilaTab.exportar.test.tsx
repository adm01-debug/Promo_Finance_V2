/**
 * Exportação da fila de sincronização: retoma o botão "Exportar" que existia
 * como stub (`exportarAuditoria` sem corpo) em `useAsaas.ts`. Trava que CSV e
 * PDF recebem a fila exibida e que a fila vazia não gera arquivo.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { mockCSV, mockPDF, mockInfo } = vi.hoisted(() => ({
  mockCSV: vi.fn(),
  mockPDF: vi.fn(),
  mockInfo: vi.fn(),
}));

vi.mock('@/lib/export-utils', () => ({
  exportToCSV: mockCSV,
  exportToPDF: mockPDF,
}));

vi.mock('sonner', () => ({ toast: { info: mockInfo, success: vi.fn(), error: vi.fn() } }));

import { FilaTab } from '../tabs/FilaTab';

const fila = [
  {
    id: 'q1',
    payment_id: 'pay_00000001',
    attempts: 2,
    max_attempts: 5,
    next_retry_at: '2026-12-08T12:00:00Z',
    status: 'FAILED',
    last_error: 'timeout do provedor',
    error_history: null,
  },
  {
    id: 'q2',
    payment_id: 'pay_00000002',
    attempts: 0,
    max_attempts: 5,
    next_retry_at: null,
    status: 'PENDING',
    last_error: null,
    error_history: null,
  },
];

function renderFila(queue = fila) {
  render(
    <FilaTab
      syncQueue={queue as never}
      loadingQueue={false}
      queueStats={{ pendentes: 1, falhas: 1, sucesso: 0, total: queue.length }}
      simularBackoff={{ mutate: vi.fn(), isPending: false } as never}
      reprocessarManualPending={false}
      onReprocess={vi.fn()}
      onViewHistory={vi.fn()}
    />
  );
}

async function abrirMenuExportar() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /exportar/i }));
}

describe('FilaTab — exportação da fila', () => {
  beforeEach(() => {
    mockCSV.mockReset();
    mockPDF.mockReset();
    mockInfo.mockReset();
  });

  it('exporta a fila em CSV', async () => {
    renderFila();
    await abrirMenuExportar();
    (await screen.findByText('CSV')).click();
    expect(mockCSV).toHaveBeenCalledTimes(1);
    expect(mockCSV.mock.calls[0][0]).toHaveLength(2);
    expect(String(mockCSV.mock.calls[0][2])).toMatch(/^fila-asaas-/);
  });

  it('exporta a fila em PDF', async () => {
    renderFila();
    await abrirMenuExportar();
    (await screen.findByText('PDF')).click();
    expect(mockPDF).toHaveBeenCalledTimes(1);
    expect(mockPDF.mock.calls[0][0]).toHaveLength(2);
  });

  it('não exporta nada com a fila vazia', () => {
    renderFila([]);
    expect(screen.getByRole('button', { name: /exportar/i })).toBeDisabled();
    expect(mockCSV).not.toHaveBeenCalled();
    expect(mockPDF).not.toHaveBeenCalled();
  });
});
