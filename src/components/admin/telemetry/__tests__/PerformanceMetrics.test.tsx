/**
 * Etapa 221: o painel de Core Web Vitals lia frontend_performance_logs cru das
 * ultimas 24h e somava no cliente. Acima de 1.000 linhas o PostgREST corta a
 * resposta em silencio, entao o cartao mostrava a media de um recorte
 * arbitrario. O teste trava a fonte: a media tem de vir da view agregada, e
 * nenhuma leitura da tabela crua pode voltar.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const fromMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...args: unknown[]) => fromMock(...args) },
}));

import { PerformanceMetrics } from '../PerformanceMetrics';

function respostaDasTabelas() {
  return {
    data: [{ metric_name: 'LCP', avg_value: 1234, count: 900 }],
    error: null,
  };
}

function encadeamento() {
  const builder: Record<string, unknown> = {};
  for (const metodo of ['select', 'gte', 'order', 'limit']) builder[metodo] = () => builder;
  builder.then = (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) =>
    Promise.resolve(respostaDasTabelas()).then(ok, fail);
  return builder;
}

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PerformanceMetrics />
    </QueryClientProvider>
  );
}

describe('PerformanceMetrics', () => {
  beforeEach(() => {
    fromMock.mockReset();
    fromMock.mockReturnValue(encadeamento());
  });

  it('le a media da view agregada e nao da tabela crua', async () => {
    renderizar();
    expect(await screen.findByText('1.23s')).toBeInTheDocument();
    expect(fromMock).toHaveBeenCalledWith('vw_frontend_performance_24h');
    expect(fromMock).not.toHaveBeenCalledWith('frontend_performance_logs');
  });

  it('mostra o valor da view, nao uma media recalculada no cliente', async () => {
    fromMock.mockReturnValue(encadeamento());
    renderizar();
    await waitFor(() => expect(screen.getByText('1.23s')).toBeInTheDocument());
  });
});
