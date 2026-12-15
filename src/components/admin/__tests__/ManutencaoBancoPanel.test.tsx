/**
 * Manutenção do banco: o que apaga ou grava só libera depois de pré-visualizar
 * (partições) / simular (backfill) e de digitar a confirmação.
 */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  role: 'admin' as string | null,
  rpc: vi.fn(),
  logs: [] as unknown[],
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ role: mocks.role }) }));
vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: { rpc: (...a: unknown[]) => mocks.rpc(...a) },
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      const b: Record<string, unknown> = {};
      b.select = () => b;
      b.in = () => b;
      b.order = () => b;
      b.limit = () => Promise.resolve({ data: mocks.logs, error: null });
      return b;
    },
  },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ManutencaoBancoPanel } from '../ManutencaoBancoPanel';

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ManutencaoBancoPanel />
    </QueryClientProvider>
  );
}

const PREVIEW = [
  {
    particao: 'logs_2024_01',
    limite_superior: '2024-02-01',
    tamanho_bytes: 2048,
    sera_removida: true,
  },
  {
    particao: 'logs_2026_12',
    limite_superior: '2027-01-01',
    tamanho_bytes: 1024,
    sera_removida: false,
  },
];

const BACKFILL = [
  { tabela: 'contas_pagar', estrategia: 'empresa_unica', registros_ajustados: 4, pendentes: 1 },
  { tabela: 'darfs', estrategia: 'empresa_unica', registros_ajustados: 0, pendentes: 0 },
];

beforeEach(() => {
  mocks.role = 'admin';
  mocks.logs = [];
  mocks.rpc.mockReset().mockImplementation((fn: string) => {
    switch (fn) {
      case 'admin_tabelas_particionadas':
        return Promise.resolve({ data: [{ tabela: 'logs', particoes: 2 }], error: null });
      case 'admin_preview_drop_old_partitions':
        return Promise.resolve({ data: PREVIEW, error: null });
      case 'admin_drop_old_partitions':
        return Promise.resolve({
          data: {
            table: 'logs',
            cutoff: '2025-12-01',
            dropped: ['logs_2024_01'],
            dropped_count: 1,
          },
          error: null,
        });
      case 'admin_backfill_empresa_id':
        return Promise.resolve({ data: BACKFILL, error: null });
      case 'admin_run_daily_cleanup':
        return Promise.resolve({
          data: {
            id: '1',
            job_name: 'daily_cleanup',
            executed_at: '2026-12-09T10:00:00Z',
            duration_ms: 12,
            success: true,
            error_message: null,
            result: { tokens_deleted: 3, login_attempts_deleted: 2 },
          },
          error: null,
        });
      default:
        return Promise.resolve({ data: null, error: { message: `rpc inesperada ${fn}` } });
    }
  });
});

describe('ManutencaoBancoPanel', () => {
  it('limpeza diária: confirma no diálogo e mostra as linhas removidas', async () => {
    montar();
    await userEvent.click(screen.getByRole('button', { name: /executar limpeza agora/i }));
    expect(mocks.rpc).not.toHaveBeenCalledWith('admin_run_daily_cleanup', undefined);
    const dialogo = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Executar' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('5 linha(s) removida(s)')
    );
  });

  it('partições: só remove após pré-visualizar e digitar o nome da tabela', async () => {
    montar();
    const seletor = await screen.findByRole('combobox');
    await waitFor(() =>
      expect(within(seletor).getByText(/logs \(2 partições\)/)).toBeInTheDocument()
    );
    // sem pré-visualização não existe botão de remover
    expect(screen.queryByRole('button', { name: /remover/i })).not.toBeInTheDocument();

    await userEvent.selectOptions(seletor, 'logs');
    await userEvent.click(screen.getByRole('button', { name: 'Pré-visualizar' }));
    expect(
      await screen.findByText(/1 de 2 partição\(ões\) de logs seriam removidas/)
    ).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith('admin_preview_drop_old_partitions', {
      p_table: 'logs',
      p_retention_months: 12,
    });
    expect(mocks.rpc).not.toHaveBeenCalledWith('admin_drop_old_partitions', expect.anything());

    await userEvent.click(screen.getByRole('button', { name: /Remover 1 partição/ }));
    const dialogo = await screen.findByRole('alertdialog');
    const confirmar = within(dialogo).getByRole('button', { name: 'Remover partições' });
    expect(confirmar).toBeDisabled();

    await userEvent.type(within(dialogo).getByLabelText('Confirmar nome da tabela'), 'outra');
    expect(confirmar).toBeDisabled();
    await userEvent.clear(within(dialogo).getByLabelText('Confirmar nome da tabela'));
    await userEvent.type(within(dialogo).getByLabelText('Confirmar nome da tabela'), 'logs');
    expect(confirmar).toBeEnabled();

    await userEvent.click(confirmar);
    await waitFor(() =>
      expect(mocks.rpc).toHaveBeenCalledWith('admin_drop_old_partitions', {
        p_table: 'logs',
        p_retention_months: 12,
        p_confirmacao: 'logs',
      })
    );
  });

  it('backfill: simula primeiro (dry-run) e só aplica com APLICAR', async () => {
    montar();
    expect(screen.queryByRole('button', { name: /aplicar backfill/i })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /simular/i }));
    expect(await screen.findByText(/4 registro\(s\) a ajustar/)).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith('admin_backfill_empresa_id', {
      _dry_run: true,
      p_confirmacao: null,
    });
    expect(screen.getByText('contas_pagar')).toBeInTheDocument();
    expect(screen.queryByText('darfs')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /aplicar backfill…/i }));
    const dialogo = await screen.findByRole('alertdialog');
    const confirmar = within(dialogo).getByRole('button', { name: 'Aplicar backfill' });
    expect(confirmar).toBeDisabled();
    await userEvent.type(
      within(dialogo).getByLabelText('Confirmar aplicação do backfill'),
      'APLICAR'
    );
    await userEvent.click(confirmar);
    await waitFor(() =>
      expect(mocks.rpc).toHaveBeenCalledWith('admin_backfill_empresa_id', {
        _dry_run: false,
        p_confirmacao: 'APLICAR',
      })
    );
  });

  it('mostra as últimas execuções registradas em cron_job_logs', async () => {
    mocks.logs = [
      {
        id: 'a',
        job_name: 'daily_cleanup',
        executed_at: '2026-12-08T06:00:00Z',
        duration_ms: 5,
        success: false,
        error_message: 'erro de teste',
        result: null,
      },
    ];
    montar();
    expect(await screen.findByText('erro de teste')).toBeInTheDocument();
    expect(screen.getByText('Limpeza diária', { selector: 'span' })).toBeInTheDocument();
  });
});
