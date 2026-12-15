/**
 * Etapa 197 / ACH-UI-04 - quando o health não responde (o cenário real de
 * indisponibilidade), a página pintava os seis serviços de verde com `||
 * 'operational'`. "Não sei" precisa aparecer como "Desconhecido".
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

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

function renderizar() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0 } },
  });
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

describe('StatusPage - serviço sem resposta vira Desconhecido (etapa 197)', () => {
  it('health com erro: os sete serviços aparecem como Desconhecido', async () => {
    invoke.mockResolvedValue({ data: null, error: new Error('indisponível') });
    renderizar();
    await screen.findByText('Status por Serviço');
    expect(screen.getAllByText('Desconhecido')).toHaveLength(7);
    expect(screen.queryByText('Operacional')).toBeNull();
    expect(screen.getByText('Status não confirmado')).toBeInTheDocument();
  });

  it('health só com database: database reflete, o resto fica Desconhecido', async () => {
    invoke.mockResolvedValue({
      data: { services: { database: { status: 'outage' } } },
      error: null,
    });
    renderizar();
    // espera a resposta do health ser aplicada (o primeiro render é o de loading)
    await waitFor(() => expect(screen.getByText('Fora do Ar')).toBeInTheDocument());
    expect(screen.getAllByText('Desconhecido')).toHaveLength(6);
    expect(screen.getByText('Status não confirmado')).toBeInTheDocument();
  });

  it('health completo operacional: os quatro serviços apurados ficam verdes e o realtime segue desconhecido', async () => {
    invoke.mockResolvedValue({
      data: {
        services: {
          edge_runtime: { status: 'operational' },
          database: { status: 'operational' },
          external_apis: {
            asaas: { status: 'operational' },
            bling: { status: 'operational' },
          },
        },
      },
      error: null,
    });
    renderizar();
    // auth, storage e realtime não são apurados pela edge: seguem desconhecidos
    await waitFor(() => expect(screen.getAllByText('Operacional')).toHaveLength(4));
    expect(screen.getAllByText('Desconhecido')).toHaveLength(3);
    // com auth/storage em aberto o selo do topo não afirma "todos operacionais"
    expect(screen.getByText('Status não confirmado')).toBeInTheDocument();
  });
});
