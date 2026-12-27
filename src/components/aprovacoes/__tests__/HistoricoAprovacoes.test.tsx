import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const base = {
  solicitado_por: 'u1',
  solicitado_em: '2026-12-01T10:00:00',
  aprovado_em: '2026-12-02T10:00:00',
  status: 'aprovado',
};
vi.mock('@/hooks/useAprovacoes', () => ({
  useSolicitacoesAprovacao: () => ({
    isLoading: false,
    data: [
      { ...base, id: 's1', aprovado_por: 'u2', conta_pagar: { descricao: 'Gráfica', valor: 900 } },
      { ...base, id: 's2', aprovado_por: 'u3', conta_pagar: { descricao: 'Frete', valor: 80 } },
      { ...base, id: 's3', aprovado_por: null, conta_pagar: { descricao: 'Tarifa', valor: 5 } },
    ],
  }),
}));
vi.mock('@/hooks/useProfilesByIds', async (original) => ({
  ...(await original<typeof import('@/hooks/useProfilesByIds')>()),
  useProfilesByIds: () => ({
    data: new Map([['u2', { id: 'u2', email: 'dora@x.com', full_name: 'Dora Diretora' }]]),
  }),
}));

import { TooltipProvider } from '@/components/ui/tooltip';
import { HistoricoAprovacoes } from '../HistoricoAprovacoes';

describe('HistoricoAprovacoes', () => {
  it('mostra quem decidiu; "Sistema" só quando não foi uma pessoa', () => {
    render(
      <TooltipProvider>
        <HistoricoAprovacoes />
      </TooltipProvider>
    );
    expect(screen.getByText('Dora Diretora')).toBeVisible();
    expect(screen.getByText('Nome não visível para você')).toBeVisible();
    expect(screen.getAllByText('Sistema')).toHaveLength(1);
  });
});
