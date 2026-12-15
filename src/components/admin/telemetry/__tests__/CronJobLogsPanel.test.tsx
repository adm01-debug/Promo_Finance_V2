import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { CronJobLogsPanel } from '../CronJobLogsPanel';
import type { CronJobLogRow } from '@/hooks/useCronJobLogs';

const limitMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        gte: () => ({
          order: () => ({
            limit: (...args: unknown[]) => limitMock(...args),
          }),
        }),
      }),
    }),
  },
}));

function linha(overrides: Partial<CronJobLogRow> = {}): CronJobLogRow {
  return {
    id: crypto.randomUUID(),
    job_name: 'sefaz-dfe-dispatcher',
    executed_at: '2026-12-06T12:00:00.000Z',
    completed_at: '2026-12-06T12:00:01.000Z',
    duration_ms: 110,
    success: true,
    error_message: null,
    ...overrides,
  };
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CronJobLogsPanel />
    </QueryClientProvider>
  );
}

describe('CronJobLogsPanel', () => {
  beforeEach(() => {
    limitMock.mockReset();
  });

  it('agrupa execuções por job e exibe a média de duração', async () => {
    limitMock.mockResolvedValue({
      data: [linha(), linha({ duration_ms: 90 }), linha({ job_name: 'daily-log-retention' })],
      error: null,
    });
    renderPanel();

    await vi.waitFor(() => {
      expect(screen.getAllByText('sefaz-dfe-dispatcher').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('2 exec.')).toBeInTheDocument();
    expect(screen.getByText('100ms')).toBeInTheDocument();
    expect(screen.getAllByText('daily-log-retention').length).toBeGreaterThan(0);
  });

  it('mostra a mensagem de erro da falha, que o pg_cron esconde', async () => {
    limitMock.mockResolvedValue({
      data: [
        linha(),
        linha({
          success: false,
          duration_ms: null,
          error_message: 'query elegíveis falhou: relação não encontrada no schema cache',
        }),
      ],
      error: null,
    });
    renderPanel();

    await vi.waitFor(() => {
      expect(
        screen.getAllByText('query elegíveis falhou: relação não encontrada no schema cache').length
      ).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('1 falha(s)').length).toBeGreaterThan(0);
  });

  it('filtra somente as execuções que falharam', async () => {
    limitMock.mockResolvedValue({
      data: [
        linha({ executed_at: '2026-12-06T10:00:00.000Z' }),
        linha({
          executed_at: '2026-12-05T09:00:00.000Z',
          success: false,
          error_message: 'timeout na SEFAZ',
        }),
      ],
      error: null,
    });
    renderPanel();

    const rotulo = (iso: string) =>
      new Date(iso).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });

    await vi.waitFor(() => {
      expect(screen.getByText(rotulo('2026-12-06T10:00:00.000Z'))).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: 'Somente falhas' }));

    expect(screen.queryByText(rotulo('2026-12-06T10:00:00.000Z'))).not.toBeInTheDocument();
    expect(screen.getByText(rotulo('2026-12-05T09:00:00.000Z'))).toBeInTheDocument();
  });

  it('exibe estado de erro amigável quando a consulta falha', async () => {
    limitMock.mockResolvedValue({ data: null, error: new Error('acesso negado') });
    renderPanel();

    await vi.waitFor(() => {
      expect(
        screen.getByText('Não foi possível carregar as execuções dos jobs agendados.')
      ).toBeInTheDocument();
    });
  });
});
