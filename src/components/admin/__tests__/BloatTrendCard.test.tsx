import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { BloatTrendCard } from '../BloatTrendCard';
import type { BloatSnapshotRow } from '@/hooks/useBloatSnapshots';

const respostas: { data: unknown; error: unknown }[] = [];
const chamadas: { from: string; eq: unknown[][]; gte: unknown[][] } = {
  from: '',
  eq: [],
  gte: [],
};

function builder() {
  const chain: Record<string, unknown> = {
    select: () => chain,
    eq: (...args: unknown[]) => {
      chamadas.eq.push(args);
      return chain;
    },
    gte: (...args: unknown[]) => {
      chamadas.gte.push(args);
      return chain;
    },
    order: () => chain,
    limit: () => chain,
    then: (resolve: (v: unknown) => unknown) =>
      Promise.resolve(respostas.shift() ?? { data: [], error: null }).then(resolve),
  };
  return chain;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      chamadas.from = tabela;
      return builder();
    },
  },
}));

function snapshot(overrides: Partial<BloatSnapshotRow> = {}): BloatSnapshotRow {
  return {
    id: crypto.randomUUID(),
    snapshot_date: '2026-12-05',
    table_name: 'contas_pagar',
    live_rows: 1500,
    dead_rows: 300,
    dead_ratio_pct: 16.67,
    total_size_bytes: 2 * 1024 * 1024,
    total_size_pretty: '2048 kB',
    last_autovacuum: '2026-12-05T03:10:00.000Z',
    last_vacuum: null,
    autovacuum_count: 4,
    ...overrides,
  };
}

const LINHAS = [
  { table_name: 'contas_receber', total_size_bytes: 1024 },
  { table_name: 'contas_pagar', total_size_bytes: 5 * 1024 * 1024 },
];

function renderCard(linhas = LINHAS) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <BloatTrendCard linhas={linhas} dias={30} />
    </QueryClientProvider>
  );
}

describe('BloatTrendCard', () => {
  beforeEach(() => {
    respostas.length = 0;
    chamadas.from = '';
    chamadas.eq = [];
    chamadas.gte = [];
  });

  it('abre pela maior tabela e lê bloat_snapshots direto da tabela por ela, mostrando a série', async () => {
    respostas.push({
      data: [
        snapshot({
          snapshot_date: '2026-12-04',
          dead_ratio_pct: 10,
          total_size_bytes: 1024 * 1024,
        }),
        snapshot({ snapshot_date: '2026-12-05', dead_ratio_pct: 16.67 }),
      ],
      error: null,
    });
    renderCard();

    await vi.waitFor(() => {
      expect(screen.getByText('10% → 16,67%')).toBeInTheDocument();
    });
    expect(chamadas.from).toBe('bloat_snapshots');
    expect(chamadas.eq[0]).toEqual(['table_name', 'contas_pagar']);
    expect(chamadas.gte[0][0]).toBe('snapshot_date');
    expect(screen.getByText('1.0 MB → 2.0 MB')).toBeInTheDocument();
    expect(screen.getByText('05/12/2026')).toBeInTheDocument();
    expect(screen.getAllByText('1.500').length).toBe(2);
  });

  it('mostra estado vazio quando não há retrato no período', async () => {
    respostas.push({ data: [], error: null });
    renderCard();
    await vi.waitFor(() => {
      expect(
        screen.getByText('Nenhum retrato diário de contas_pagar nos últimos 30 dias.')
      ).toBeInTheDocument();
    });
  });

  it('mostra erro com botão de nova tentativa quando a leitura falha', async () => {
    respostas.push({ data: null, error: { message: 'permission denied' } });
    renderCard();
    await vi.waitFor(() => {
      expect(
        screen.getByText('Não foi possível carregar a tendência de bloat.')
      ).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('sem tabelas no estado atual não consulta o banco e orienta o usuário', () => {
    renderCard([]);
    expect(screen.getByText('Escolha uma tabela para ver a tendência.')).toBeInTheDocument();
    expect(chamadas.from).toBe('');
  });
});
