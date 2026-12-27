import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { resposta } = vi.hoisted(() => ({ resposta: { data: [] as unknown[], error: null } }));
vi.mock('@/integrations/supabase/client', () => {
  const q: Record<string, unknown> = {};
  for (const m of ['select', 'not', 'gte']) q[m] = () => q;
  q.order = () => Promise.resolve(resposta);
  return { supabase: { from: () => q } };
});

import { ComprasEncerradasCard } from '../ComprasEncerradasCard';

const abrir = (data: unknown[]) => {
  resposta.data = data;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ComprasEncerradasCard />
    </QueryClientProvider>
  );
};
const compra = {
  supply_pedido_compra_id: 'o1',
  compra_numero: 'OC-1',
  quantidade_total: 100,
  quantidade_final: 30,
  motivo: 'sem estoque',
  valor_total: 1000,
  valor_faltante: 700,
  valor_a_pagar: 300,
  valor_a_recuperar: 200,
  encerrada_em: '2026-12-27',
};

describe('ComprasEncerradasCard', () => {
  it('mostra a diferença e o que já saiu a mais', async () => {
    abrir([compra]);
    expect(await screen.findByText(/OC-1: 30 de 100 peças/)).toBeInTheDocument();
    expect(screen.getByText(/Diferença/)).toHaveTextContent('700,00');
    expect(screen.getByText(/a recuperar do fornecedor/)).toHaveTextContent('200,00');
  });

  it('sem nada pago a mais, não fala em recuperar; sem compra, não aparece', async () => {
    const { unmount } = abrir([{ ...compra, valor_a_recuperar: 0 }]);
    await screen.findByText(/OC-1/);
    expect(screen.queryByText(/a recuperar/)).not.toBeInTheDocument();
    unmount();
    const { container } = abrir([]);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
