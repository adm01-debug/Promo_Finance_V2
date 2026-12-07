/**
 * Etapa 196 / ACH-UI-04 - a página pública de status exibia uptime de 90 dias,
 * latência média e incidentes de 24h a partir de constantes no código, ao lado
 * de uma cláusula de crédito de SLA. Não existe série histórica para alimentar
 * os cards (slo_metrics_diarias está sem linhas em produção), então eles saem;
 * o que é dado real ("Status por Serviço", vindo da edge `health`) fica.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const invoke = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

import StatusPage from '../StatusPage';

const HEALTH = {
  status: 'operational',
  services: {
    edge_runtime: { status: 'operational' },
    database: { status: 'operational' },
    auth: { status: 'operational' },
    storage: { status: 'operational' },
    realtime: { status: 'degraded' },
    integrations: { status: 'operational' },
  },
};

function renderizar() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/status']}>
        <TooltipProvider>
          <StatusPage />
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('StatusPage - sem métricas fabricadas (etapa 196)', () => {
  it('não exibe cards de uptime, latência ou incidentes', async () => {
    invoke.mockResolvedValue({ data: HEALTH, error: null });
    renderizar();
    await screen.findByText('Status por Serviço');
    expect(screen.queryByText(/Uptime \(90 dias\)/i)).toBeNull();
    expect(screen.queryByText(/Latência Média/i)).toBeNull();
    expect(screen.queryByText(/Incidentes \(24h\)/i)).toBeNull();
    expect(document.body.textContent).not.toContain('99.98');
  });

  it('a lista Status por Serviço continua lendo a edge health de verdade', async () => {
    invoke.mockResolvedValue({ data: HEALTH, error: null });
    renderizar();
    await waitFor(() => expect(invoke).toHaveBeenCalledWith('health'));
    expect(await screen.findByText('Status por Serviço')).toBeInTheDocument();
  });

  it('o código-fonte não voltou a cravar os números', () => {
    const src = readFileSync(join(__dirname, '..', 'StatusPage.tsx'), 'utf-8');
    for (const marcador of ['99.98', 'public-status-metrics', 'incidents24h', 'latencyMs']) {
      expect(src, marcador).not.toContain(marcador);
    }
  });
});
