/**
 * `auth_logs` recebe ~600 validações de IP/país por dia (edge function
 * validate-ip-geo) e nenhuma tela lia a tabela. Cobre KPIs, rankings,
 * bloqueios, estado vazio e erro de RLS.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ValidacoesIpGeoPanel } from '../ValidacoesIpGeoPanel';

const mocks = vi.hoisted(() => ({
  linhas: [] as unknown[],
  erro: null as { message: string } | null,
  contagens: { total24h: 0, bloqueios: 0 },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: (_cols: string, opts?: { head?: boolean }) => {
        if (opts?.head) {
          const b = {
            gte: () => Promise.resolve({ count: mocks.contagens.total24h, error: null }),
            eq: () => Promise.resolve({ count: mocks.contagens.bloqueios, error: null }),
          };
          return b;
        }
        return {
          order: () => ({
            limit: () => Promise.resolve({ data: mocks.linhas, error: mocks.erro }),
          }),
        };
      },
    }),
  },
}));

function linha(id: string, ip: string, pais: string, success = true) {
  return {
    id,
    event_type: success ? 'ip_geo_validation_ok' : 'ip_geo_validation_denied',
    ip_address: `${ip}/32`,
    success,
    failure_reason: success ? null : 'pais_nao_permitido',
    metadata: { country: pais, source: 'ipapi' },
    created_at: '2026-12-07T01:00:00Z',
  };
}

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ValidacoesIpGeoPanel />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  mocks.linhas = [];
  mocks.erro = null;
  mocks.contagens = { total24h: 0, bloqueios: 0 };
});

describe('ValidacoesIpGeoPanel', () => {
  it('mostra KPIs, ranking de países/IPs e bloqueios', async () => {
    mocks.linhas = [
      linha('1', '51.8.190.213', 'US'),
      linha('2', '51.8.190.213', 'US'),
      linha('3', '200.1.1.1', 'BR'),
      linha('4', '9.9.9.9', 'RU', false),
    ];
    mocks.contagens = { total24h: 608, bloqueios: 70 };
    renderizar();
    expect(await screen.findByText('608')).toBeTruthy();
    expect(screen.getByText('Bloqueios (90 dias)')).toBeTruthy();
    expect(screen.getAllByText('51.8.190.213').length).toBeGreaterThan(0);
    expect(screen.getByText('pais_nao_permitido', { exact: false })).toBeTruthy();
    expect(screen.getByText('US')).toBeTruthy();
  });

  it('avisa quando não há bloqueio na amostra', async () => {
    mocks.linhas = [linha('1', '1.1.1.1', 'US')];
    renderizar();
    expect(await screen.findByText(/Nenhum bloqueio entre as últimas/)).toBeTruthy();
  });

  it('mostra estado vazio', async () => {
    renderizar();
    expect(await screen.findByText('Nenhuma validação registrada.')).toBeTruthy();
  });

  it('mostra o erro de acesso', async () => {
    mocks.erro = { message: 'permission denied for table auth_logs' };
    renderizar();
    await waitFor(() => expect(screen.getByText(/permission denied/)).toBeTruthy());
  });
});
