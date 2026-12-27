/**
 * Etapa 198 / ACH-UI-05 - cinco botões de ação eram habilitados, prometiam
 * clique e não tinham handler nenhum. A convenção do repositório
 * (admin/ApiManagement.tsx: `disabled` + `title` com o motivo) é o que
 * comunica a limitação; "Conciliação" ganhou o link real para /conciliacao.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

vi.mock('@/hooks/useEmpresaEmUso', () => ({
  useEmpresaEmUso: () => ({ empresa: { id: 'emp-1' }, opcoes: [], temEscolha: false }),
}));
vi.mock('@/components/empresa/EscolhaDaEmpresa', () => ({ EscolhaDaEmpresa: () => null }));
vi.mock('@/components/integracoes/OpenFinancePanel', () => ({ OpenFinancePanel: () => null }));
vi.mock('@/components/integracoes/WhatsAppConfigPanel', () => ({
  WhatsAppConfigPanel: () => null,
}));
vi.mock('@/components/admin/WebhookSimulator', () => ({ WebhookSimulator: () => null }));
vi.mock('@/components/pix-hub/PixDashboardRealtime', () => ({ PixDashboardRealtime: () => null }));
vi.mock('@/components/pix-hub/PixTemplates', () => ({ PixTemplates: () => null }));
vi.mock('@/components/pix-hub/AprovacaoRapidaMobile', () => ({
  AprovacaoRapidaMobile: () => null,
}));
vi.mock('@/components/pix-hub/PixRecebimento', () => ({ PixRecebimento: () => null }));
vi.mock('@/components/asaas/NovaCobrancaDialog', () => ({ NovaCobrancaDialog: () => null }));
vi.mock('@/hooks/useFinancialData', () => ({ useEmpresas: () => ({ data: [] }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }),
    functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) },
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

import Integracoes from '../Integracoes';
import PixHub from '../PixHub';

function renderizar(ui: React.ReactElement, rota = '/') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[rota]}>
        <TooltipProvider>{ui}</TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Botões de ação sem handler (etapa 198)', () => {
  it('Nova Integração e Rotacionar Chaves Master ficam desabilitados com motivo', () => {
    // aba via URL (?tab=credentials): é assim que o deep-link de aba funciona
    renderizar(<Integracoes />, '/integracoes?tab=credentials');
    const nova = screen.getByRole('button', { name: /Nova Integração/ });
    const rotacionar = screen.getByRole('button', { name: /Rotacionar Chaves Master/ });
    expect(nova).toBeDisabled();
    expect(rotacionar).toBeDisabled();
    expect(nova).toHaveAttribute('title', expect.stringContaining('ainda não'));
    expect(rotacionar).toHaveAttribute(
      'title',
      expect.stringContaining('nenhuma chave é rotacionada')
    );
  });

  it('Conciliação do PixHub leva para a tela de conciliação', () => {
    renderizar(<PixHub />);
    const link = screen.getByRole('link', { name: /Conciliação/ });
    expect(link).toHaveAttribute('href', '/conciliacao');
  });

  it('Receber via PIX continua funcional (não regrediu)', () => {
    renderizar(<PixHub />);
    expect(screen.getByRole('button', { name: /Receber via PIX/ })).toBeEnabled();
  });
});
