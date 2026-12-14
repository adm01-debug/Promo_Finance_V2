import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OpenFinanceConsentList } from '../OpenFinanceConsentList';

const consent = {
  id: 'consent-1',
  institution_id: 'inst-1',
  status: 'authorized',
  created_at: '2026-11-01T10:00:00Z',
};

describe('OpenFinanceConsentList - acoes sem provedor homologado', () => {
  it('deixa Saldos e Extrato indisponiveis em vez de botoes mortos', () => {
    render(
      <OpenFinanceConsentList
        consents={[consent]}
        institutions={[{ id: 'inst-1', name: 'Banco Teste' }]}
        loading={false}
        revoking={false}
        onImport={vi.fn()}
        onRevoke={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /saldos/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /extrato/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /importar/i })).toBeEnabled();
  });
});
