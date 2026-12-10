/**
 * Etapa 195 - os cards de integração tinham cursor-pointer e ícone de "abrir"
 * no hover, mas o clique não fazia nada e as telas de Bling, Asaas e Bitrix24
 * estavam órfãs. O card com destino precisa ser um link de verdade; o card sem
 * destino precisa parar de prometer clique.
 */
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useUrlTab', () => ({ useUrlTab: () => ['open-finance', vi.fn()] }));
vi.mock('@/components/integracoes/OpenFinancePanel', () => ({ OpenFinancePanel: () => null }));
vi.mock('@/components/integracoes/WhatsAppConfigPanel', () => ({
  WhatsAppConfigPanel: () => null,
}));
vi.mock('@/components/api/DocumentacaoAPI', () => ({ DocumentacaoAPI: () => null }));
vi.mock('@/components/admin/WebhookSimulator', () => ({ WebhookSimulator: () => null }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => true }),
}));

import Integracoes from '../Integracoes';

function renderizar() {
  return render(
    <MemoryRouter initialEntries={['/integracoes']}>
      <Integracoes />
    </MemoryRouter>
  );
}

describe('Integracoes - cards levam às telas de destino (etapa 195)', () => {
  it('Bling, Asaas e Bitrix24 são links para as telas filhas', () => {
    renderizar();
    for (const href of ['/bling', '/asaas', '/bitrix24']) {
      const link = document.querySelector(`a[href="${href}"]`);
      expect(link, href).not.toBeNull();
    }
  });

  it('o card "WhatsApp IA" não é link nem promete clique', () => {
    renderizar();
    const titulo = Array.from(document.querySelectorAll('h4')).find((h) =>
      h.textContent?.includes('WhatsApp IA')
    );
    expect(titulo).toBeDefined();
    const card = titulo!.closest(
      '[data-slot="card"], .rounded-xl, .rounded-lg'
    ) as HTMLElement | null;
    const alvo = card ?? titulo!.parentElement!;
    expect(alvo.closest('a')).toBeNull();
    expect(alvo.className).not.toContain('cursor-pointer');
    // ícone de "abrir" no hover também não deve aparecer
    expect(alvo.querySelector('svg.lucide-external-link')).toBeNull();
  });
});
