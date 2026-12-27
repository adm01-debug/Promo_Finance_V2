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

type Resposta = { data: unknown; error: unknown };

const RESPOSTA_PERFORMANCE: Resposta = {
  data: [{ metric_name: 'LCP', avg_value: 1234, count: 900 }],
  error: null,
};
const RESPOSTA_NAVEGACAO: Resposta = {
  data: [
    {
      url: 'https://app.promofinance.com.br/contas-pagar',
      visitas: 12,
      permanencia_media_ms: 4200,
    },
  ],
  error: null,
};
const RESPOSTA_VOLTAR: Resposta = {
  data: [{ origem: 'https://app.promofinance.com.br/contas-receber', metodo: 'button', voltas: 3 }],
  error: null,
};

let respostas: Record<string, Resposta> = {};

function encadeamento(tabela: string) {
  const builder: Record<string, unknown> = {};
  for (const metodo of ['select', 'gte', 'order', 'limit']) builder[metodo] = () => builder;
  builder.then = (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) =>
    Promise.resolve(respostas[tabela] ?? { data: [], error: null }).then(ok, fail);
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
    respostas = {
      vw_frontend_performance_24h: RESPOSTA_PERFORMANCE,
      vw_navegacao_7d: RESPOSTA_NAVEGACAO,
      vw_navegacao_voltar_7d: RESPOSTA_VOLTAR,
    };
    fromMock.mockReset();
    fromMock.mockImplementation((tabela: string) => encadeamento(tabela));
  });

  it('le a media da view agregada e nao da tabela crua', async () => {
    renderizar();
    expect(await screen.findByText('1.23s')).toBeInTheDocument();
    expect(fromMock).toHaveBeenCalledWith('vw_frontend_performance_24h');
    expect(fromMock).not.toHaveBeenCalledWith('frontend_performance_logs');
  });

  it('mostra o valor da view, nao uma media recalculada no cliente', async () => {
    renderizar();
    await waitFor(() => expect(screen.getByText('1.23s')).toBeInTheDocument());
  });

  it('mostra as rotas mais visitadas e o Voltar por metodo (N-151/N-152)', async () => {
    renderizar();
    expect(await screen.findByText(/Navegação \(7 dias\)/)).toBeInTheDocument();
    expect(fromMock).toHaveBeenCalledWith('vw_navegacao_7d');
    expect(fromMock).toHaveBeenCalledWith('vw_navegacao_voltar_7d');
    expect(await screen.findByText('/contas-pagar')).toBeInTheDocument();
    expect(await screen.findByText('/contas-receber')).toBeInTheDocument();
    expect(screen.getByText(/button · 3/)).toBeInTheDocument();
  });

  it('mostra estado vazio quando ainda nao ha eventos de navegacao', async () => {
    respostas = {
      vw_frontend_performance_24h: RESPOSTA_PERFORMANCE,
      vw_navegacao_7d: { data: [], error: null },
      vw_navegacao_voltar_7d: { data: [], error: null },
    };
    renderizar();
    expect(await screen.findByText(/Ainda sem eventos de navegação/)).toBeInTheDocument();
  });
});
