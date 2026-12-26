/**
 * Etapa 198 / ACH-UI-05: botões de ação que não faziam nada. Aqui o webhook
 * ganhou destino real: a documentação do webhook aponta para a administração
 * de chaves. O caso da DocumentacaoAPI saiu na E014 do plano de 200 etapas
 * (a tela documentava uma API pública que não existe — D11 opção A).
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => ({ limit: () => Promise.resolve({ data: [], error: null }) }),
      }),
    }),
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: vi.fn(),
  },
}));

import { WebhookConfigPanel } from '../WebhookConfigPanel';

function renderizar(ui: React.ReactElement) {
  return render(<MemoryRouter initialEntries={['/contas-receber']}>{ui}</MemoryRouter>);
}

describe('Ações de API e webhook têm destino real', () => {
  it('Webhook de baixa automática leva para a administração de chaves', async () => {
    renderizar(<WebhookConfigPanel />);
    const link = await screen.findByRole('link', { name: /Ver documentação completa da API/i });
    expect(link).toHaveAttribute('href', '/admin/api');
  });
});
