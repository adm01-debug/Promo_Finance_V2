/**
 * Etapa 198 / ACH-UI-05: botões de ação que não faziam nada. Aqui os dois
 * ganharam destino real: a chave de API agora aponta para a administração de
 * chaves e a documentação do webhook aponta para a aba de documentação da API.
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
import { DocumentacaoAPI } from '@/components/api/DocumentacaoAPI';

function renderizar(ui: React.ReactElement) {
  return render(<MemoryRouter initialEntries={['/contas-receber']}>{ui}</MemoryRouter>);
}

describe('Ações de API e webhook têm destino real', () => {
  it('Documentação da API leva à administração de chaves', () => {
    renderizar(<DocumentacaoAPI />);
    expect(screen.getByRole('link', { name: /Gerenciar Chaves/i })).toHaveAttribute(
      'href',
      '/admin/api'
    );
    expect(screen.queryByRole('button', { name: /Gerar Nova Chave/i })).toBeNull();
  });

  it('Webhook de baixa automática leva para a administração de chaves', async () => {
    renderizar(<WebhookConfigPanel />);
    const link = await screen.findByRole('link', { name: /Ver documentação completa da API/i });
    expect(link).toHaveAttribute('href', '/admin/api');
  });
});
