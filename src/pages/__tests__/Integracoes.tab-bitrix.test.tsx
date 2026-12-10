/**
 * Etapa 157 - a aba Bitrix24 do painel de webhooks foi montada na pagina, mas
 * ficou fora de INTEGRACOES_TABS: useUrlTab valida o `?tab=` contra essa lista,
 * entao o deep-link ?tab=bitrix caia em open-finance e a aba nunca abria por
 * URL. Este teste trava a lista.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/components/integracoes/OpenFinancePanel', () => ({ OpenFinancePanel: () => null }));
vi.mock('@/components/integracoes/WhatsAppConfigPanel', () => ({
  WhatsAppConfigPanel: () => null,
}));
vi.mock('@/components/integracoes/BitrixWebhookPanel', () => ({
  BitrixWebhookPanel: () => <div>painel-webhook-bitrix</div>,
}));
vi.mock('@/components/integracoes/BitrixConexaoStatus', () => ({
  BitrixConexaoCard: () => null,
}));
vi.mock('@/components/integracoes/BitrixEstagiosPanel', () => ({
  BitrixEstagiosPanel: () => null,
}));
vi.mock('@/components/integracoes/WebhookReplayPanel', () => ({ WebhookReplayPanel: () => null }));
vi.mock('@/components/api/DocumentacaoAPI', () => ({ DocumentacaoAPI: () => null }));
vi.mock('@/components/admin/WebhookSimulator', () => ({ WebhookSimulator: () => null }));

import Integracoes from '../Integracoes';

describe('Integracoes - deep-link da aba Bitrix24 (etapa 157)', () => {
  it('?tab=bitrix abre a aba do painel de webhook', async () => {
    render(
      <MemoryRouter initialEntries={['/integracoes?tab=bitrix']}>
        <Integracoes />
      </MemoryRouter>
    );
    expect(await screen.findByText('painel-webhook-bitrix')).toBeInTheDocument();
    const trigger = screen.getByRole('tab', { name: /bitrix24/i });
    expect(trigger).toHaveAttribute('aria-selected', 'true');
  });
});
