/**
 * N-124/N-125/N-129/N-130 - importação de lançamentos por CSV:
 * - preview e lote gravando marcam trabalho não salvo;
 * - Voltar do browser no preview pede confirmação e, confirmado, volta ao
 *   upload sem fechar o dialog;
 * - Escape/overlay no preview pede confirmação antes de descartar;
 * - lote interrompido mostra quantos lançamentos o checkpoint confirmou.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { hasUnsavedChanges } from '@/lib/unsaved-guard';

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  isPending: false,
  peek: vi.fn(),
}));

vi.mock('@/hooks/useLancamentosContabeis', () => ({
  useImportLancamentosLote: () => ({ mutateAsync: mocks.mutateAsync, isPending: mocks.isPending }),
}));

vi.mock('@/lib/lancamentos-csv-importer', async (orig) => ({
  ...(await orig<typeof import('@/lib/lancamentos-csv-importer')>()),
  parseLancamentosCsv: vi.fn(async () => ({
    lancamentos: [
      {
        ref: 'L1',
        data: '2026-01-10',
        historico: 'Teste',
        partidas: [
          { conta_id: 'a', conta_codigo: '1.1', tipo: 'D', valor: 10, linha: 2 },
          { conta_id: 'b', conta_codigo: '2.1', tipo: 'C', valor: 10, linha: 3 },
        ],
        total_debito: 10,
        total_credito: 10,
        balanceado: true,
        warnings: [],
      },
    ],
    errors: [],
    warnings: [],
    separator: ';',
    encoding: 'utf-8',
    totalLines: 3,
    totalPartidas: 2,
  })),
}));

vi.mock('@/lib/import-checkpoint', async (orig) => ({
  ...(await orig<typeof import('@/lib/import-checkpoint')>()),
  peekImportCheckpoint: mocks.peek,
}));

import { ModalHistoryManager } from '@/components/navigation/ModalHistoryManager';
import { UnsavedGuardProvider } from '@/components/navigation/UnsavedGuardProvider';
import { ImportLancamentosCSVDialog } from '../ImportLancamentosCSVDialog';

function montar() {
  return render(
    <MemoryRouter initialEntries={['/contabilidade']}>
      <ModalHistoryManager />
      <UnsavedGuardProvider>
        <ImportLancamentosCSVDialog empresaId="e1" planoContas={[]} ano={2026} />
      </UnsavedGuardProvider>
    </MemoryRouter>
  );
}

async function abrirComArquivo() {
  await userEvent.click(screen.getByRole('button', { name: /Importar CSV/ }));
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File(['lancamento_ref;data\nL1;2026-01-10'], 'lotes.csv', { type: 'text/csv' });
  // jsdom não implementa Blob.text() em todas as versões.
  Object.defineProperty(file, 'slice', {
    value: () => ({ text: async () => 'lancamento_ref;data' }),
  });
  fireEvent.change(input, { target: { files: [file] } });
  await screen.findByRole('button', { name: /Importar 1 lançamento/ });
}

beforeEach(() => {
  mocks.isPending = false;
  mocks.mutateAsync.mockReset();
  mocks.peek.mockReset().mockReturnValue(null);
  window.history.replaceState(null, '');
});

afterEach(async () => {
  cleanup();
  await new Promise((r) => setTimeout(r, 300));
});

describe('ImportLancamentosCSVDialog — trabalho não salvo', () => {
  it('upload é limpo; preview marca trabalho não salvo (N-124)', async () => {
    montar();
    await abrirComArquivo();
    expect(hasUnsavedChanges()).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'Trocar arquivo' }));
    await waitFor(() => expect(hasUnsavedChanges()).toBe(false));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('Escape no preview pede confirmação e só descarta ao confirmar (N-129)', async () => {
    montar();
    await abrirComArquivo();

    await userEvent.keyboard('{Escape}');
    expect(await screen.findByText('Descartar a importação em andamento?')).toBeInTheDocument();
    // Fica por baixo da confirmação, que é modal: continua na tela, fora do alcance.
    expect(
      screen.getByRole('button', { name: /Importar 1 lançamento/, hidden: true })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Importar 1 lançamento/ })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Continuar importação' }));
    await waitFor(() =>
      expect(screen.queryByText('Descartar a importação em andamento?')).not.toBeInTheDocument()
    );
    expect(screen.getByRole('button', { name: /Importar 1 lançamento/ })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /Importar 1 lançamento/ })
      ).not.toBeInTheDocument()
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('Voltar do browser no preview pede confirmação antes de descartar (N-125, N-129)', async () => {
    montar();
    await abrirComArquivo();
    // Aguarda marcador do modal e sentinela da guarda.
    await waitFor(() => expect(window.history.state?.__unsaved_guard__).toBe(true));

    await act(async () => {
      window.history.back();
    });

    // O arquivo lido não some em silêncio: o Voltar pede confirmação.
    expect(await screen.findByText('Descartar a importação em andamento?')).toBeInTheDocument();
    // Fica por baixo da confirmação, que é modal: continua na tela, fora do alcance.
    expect(
      screen.getByRole('button', { name: /Importar 1 lançamento/, hidden: true })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Importar 1 lançamento/ })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Continuar importação' }));
    await waitFor(() =>
      expect(screen.queryByText('Descartar a importação em andamento?')).not.toBeInTheDocument()
    );
    expect(screen.getByRole('button', { name: /Importar 1 lançamento/ })).toBeInTheDocument();
    expect(hasUnsavedChanges()).toBe(true);

    await waitFor(() => expect(window.history.state?.__unsaved_guard__).toBe(true));
    await act(async () => {
      window.history.back();
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Descartar' }));

    // Confirmado: recua ao upload sem fechar a importação.
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /Importar 1 lançamento/ })
      ).not.toBeInTheDocument()
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toBeInTheDocument();
    await waitFor(() => expect(hasUnsavedChanges()).toBe(false));
  });

  it('lote interrompido mostra quantos lançamentos o checkpoint confirmou (N-130)', async () => {
    mocks.mutateAsync.mockRejectedValue(new Error('Sessão expirada'));
    montar();
    await abrirComArquivo();
    // O checkpoint registrou o lançamento confirmado antes da queda.
    mocks.peek.mockReturnValue({ refs: ['L1'], total: 1, updatedAt: Date.now() });
    await userEvent.click(screen.getByRole('button', { name: /Importar 1 lançamento/ }));

    expect(await screen.findByText('Importação interrompida')).toBeInTheDocument();
    expect(screen.getByText('Sessão expirada')).toBeInTheDocument();
    expect(screen.getByTestId('confirmados-checkpoint')).toHaveTextContent('1 de 1 lançamento(s)');
  });
});

describe('ImportLancamentosCSVDialog — lote gravando', () => {
  it('importação em andamento marca trabalho não salvo (beforeunload) (N-130)', async () => {
    mocks.isPending = true;
    mocks.mutateAsync.mockReturnValue(new Promise(() => {}));
    montar();
    await userEvent.click(screen.getByRole('button', { name: /Importar CSV/ }));
    await waitFor(() => expect(hasUnsavedChanges()).toBe(true));
    const ev = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
});
