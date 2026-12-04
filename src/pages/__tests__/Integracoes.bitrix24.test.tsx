/**
 * Etapa 157 — `BitrixWebhookPanel` tinha 269 linhas prontas e nenhum importador,
 * enquanto a Edge Function `bitrix24-webhook` recebia eventos sem uma tela para
 * ver se chegaram. A aba `bitrix24` da página de Integrações liga o painel e é
 * alcançável por deep-link (`?tab=bitrix24`).
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import Integracoes from '../Integracoes';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => ({ limit: () => Promise.resolve({ data: [], error: null }) }) }),
    }),
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/integracoes/OpenFinancePanel', () => ({
  OpenFinancePanel: () => <div>painel-open-finance</div>,
}));
vi.mock('@/components/integracoes/WhatsAppConfigPanel', () => ({
  WhatsAppConfigPanel: () => <div>painel-whatsapp</div>,
}));
vi.mock('@/components/api/DocumentacaoAPI', () => ({
  DocumentacaoAPI: () => <div>painel-api</div>,
}));
vi.mock('@/components/admin/WebhookSimulator', () => ({
  WebhookSimulator: () => <div>painel-simulacao</div>,
}));

function renderComTab(tab: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/integracoes?tab=${tab}`]}>
        <Integracoes />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Integrações — aba Bitrix24 (etapa 157)', () => {
  it('?tab=bitrix24 abre a aba e renderiza o painel do webhook', async () => {
    renderComTab('bitrix24');

    const aba = await screen.findByRole('tab', { name: /bitrix24/i });
    expect(aba).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Webhooks Bitrix24')).toBeInTheDocument();
  });

  it('sem o parâmetro, a aba padrão continua sendo Open Finance', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/integracoes']}>
          <Integracoes />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('painel-open-finance')).toBeInTheDocument();
    expect(screen.queryByText('Webhooks Bitrix24')).not.toBeInTheDocument();
  });
});
