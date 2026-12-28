import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { ajustes, encerradas } = vi.hoisted(() => ({
  ajustes: { data: [] as unknown[], error: null },
  encerradas: { data: [] as unknown[], error: null },
}));
vi.mock('@/integrations/supabase/client', () => {
  const q: Record<string, unknown> = {};
  for (const m of ['select', 'gte']) q[m] = () => q;
  q.order = () => Promise.resolve(ajustes);
  q.in = () => Promise.resolve(encerradas);
  return { supabase: { from: () => q } };
});

import { ComprasEncerradasCard } from '../ComprasEncerradasCard';

const compra = {
  supply_pedido_compra_id: 'o1',
  compra_numero: 'OC-1',
  valor_total: 1000,
  valor_faltante: 700,
  valor_abatido: 0,
  valor_a_pagar: 300,
  valor_a_recuperar: 200,
  valor_a_completar: 0,
  atualizado_em: '2026-12-27',
};
const encerrada = {
  supply_pedido_compra_id: 'o1',
  quantidade_total: 100,
  quantidade_final: 30,
  motivo: 'sem estoque',
  encerrada_em: '2026-12-27',
};
const abrir = (data: unknown[], fechadas: unknown[] = [encerrada]) => {
  ajustes.data = data;
  encerradas.data = fechadas;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ComprasEncerradasCard />
    </QueryClientProvider>
  );
};

describe('ComprasEncerradasCard', () => {
  it('mostra a diferença e o que já saiu a mais', async () => {
    abrir([compra]);
    expect(await screen.findByText(/OC-1: 30 de 100 peças/)).toBeInTheDocument();
    expect(screen.getByText(/Diferença/)).toHaveTextContent('700,00');
    expect(screen.queryByText(/Desconto da ocorrência/)).not.toBeInTheDocument();
    expect(screen.getByText(/a recuperar do fornecedor/)).toHaveTextContent('200,00');
  });

  it('compra só com desconto de ocorrência', async () => {
    abrir(
      [
        {
          ...compra,
          valor_faltante: 0,
          valor_abatido: 80,
          valor_a_pagar: 920,
          valor_a_recuperar: 0,
        },
      ],
      []
    );
    expect(await screen.findByText(/Desconto da ocorrência/)).toHaveTextContent('80,00');
    expect(screen.queryByText(/Diferença/)).not.toBeInTheDocument();
    expect(screen.queryByText(/a recuperar/)).not.toBeInTheDocument();
  });

  it('desconto que diminuiu depois de pago mostra quanto falta', async () => {
    abrir([{ ...compra, valor_a_recuperar: 0, valor_a_completar: 150 }], []);
    expect(await screen.findByText(/para o fornecedor/)).toHaveTextContent('150,00');
  });

  it('desconto retirado: a compra volta ao valor cheio e sai da lista', async () => {
    const { container } = abrir(
      [{ ...compra, valor_faltante: 0, valor_a_pagar: 1000, valor_a_recuperar: 0 }],
      []
    );
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('sem compra ajustada, não aparece', async () => {
    const { container } = abrir([]);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
