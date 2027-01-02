/**
 * Item 43 da auditoria de pendências: os quatro KPIs do Hub de Integrações
 * eram literais fixos ("Ativas: 4", "Em Configuração: 2", "Endpoints API: 54",
 * "Requisições/24h: 12.4k") e nem batiam com a lista de conectores logo
 * abaixo. Agora derivam da lista e dos endpoints documentados; o tráfego
 * aparece como não instrumentado.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useUrlTab', () => ({ useUrlTab: () => ['open-finance', vi.fn()] }));
vi.mock('@/components/integracoes/OpenFinancePanel', () => ({ OpenFinancePanel: () => null }));
vi.mock('@/components/integracoes/WhatsAppConfigPanel', () => ({
  WhatsAppConfigPanel: () => null,
}));
vi.mock('@/components/admin/WebhookSimulator', () => ({ WebhookSimulator: () => null }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => true }),
}));

import Integracoes from '../Integracoes';

function valorDoKpi(rotulo: string): string {
  const label = Array.from(document.querySelectorAll('p')).find(
    (p) => p.textContent?.trim() === rotulo
  );
  expect(label, rotulo).toBeDefined();
  return label!.nextElementSibling?.textContent?.trim() ?? '';
}

describe('Integracoes - KPIs com fonte (item 43)', () => {
  it('conta conectores ativos e em configuração a partir da lista real', () => {
    render(
      <MemoryRouter initialEntries={['/integracoes']}>
        <Integracoes />
      </MemoryRouter>
    );
    expect(valorDoKpi('Ativas')).toBe('3');
    expect(valorDoKpi('Em Configuração')).toBe('0');
  });

  it('não oferece API pública que não existe (E014)', () => {
    render(
      <MemoryRouter initialEntries={['/integracoes?tab=api-docs']}>
        <Integracoes />
      </MemoryRouter>
    );
    expect(screen.queryByRole('tab', { name: /API & Webhooks/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Endpoints documentados')).not.toBeInTheDocument();
    expect(screen.queryByText('Documentação da API')).not.toBeInTheDocument();
    expect(screen.queryByText('/api/contas-receber')).not.toBeInTheDocument();
  });

  it('não exibe tráfego inventado nem o contador antigo de endpoints', () => {
    render(
      <MemoryRouter initialEntries={['/integracoes']}>
        <Integracoes />
      </MemoryRouter>
    );
    const texto = document.body.textContent ?? '';
    expect(texto).not.toContain('12.4k');
    expect(valorDoKpi('Requisições/24h')).toBe('—');
    expect(texto).toContain('não é instrumentado');
  });
});
