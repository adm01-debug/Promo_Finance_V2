import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { IndexUsagePanel } from '../IndexUsagePanel';
import type { IndexUsageRow } from '@/hooks/useIndexUsage';

const respostas: { data: unknown; error: unknown }[] = [];

function builder() {
  const chain: Record<string, unknown> = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    limit: () => chain,
    then: (resolve: (v: unknown) => unknown) =>
      Promise.resolve(respostas.shift() ?? { data: [], error: null }).then(resolve),
  };
  return chain;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => builder() },
}));

function linha(overrides: Partial<IndexUsageRow> = {}): IndexUsageRow {
  return {
    id: crypto.randomUUID(),
    schema_name: 'public',
    table_name: 'contas_pagar',
    index_name: 'idx_contas_pagar_vencimento',
    idx_scan: 0,
    index_size_bytes: 2 * 1024 * 1024,
    size_bytes: null,
    is_unique: false,
    is_primary: false,
    captured_at: '2026-12-06T04:20:00.000Z',
    ...overrides,
  };
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <IndexUsagePanel />
    </QueryClientProvider>
  );
}

describe('IndexUsagePanel', () => {
  beforeEach(() => {
    respostas.length = 0;
  });

  it('conta os índices nunca usados e o disco que eles ocupam', async () => {
    respostas.push(
      { data: [{ captured_at: '2026-12-06T04:20:00.000Z' }], error: null },
      {
        data: [
          linha(),
          linha({
            index_name: 'idx_nfe_chave',
            table_name: 'nfe_recebidas',
            index_size_bytes: 1024 * 1024,
          }),
          linha({ index_name: 'contas_pagar_pkey', is_primary: true }),
          linha({ index_name: 'idx_usado', idx_scan: 4210, index_size_bytes: 512 }),
        ],
        error: null,
      }
    );
    renderPanel();

    await vi.waitFor(() => {
      expect(screen.getByText('2 nunca usado(s)')).toBeInTheDocument();
    });
    expect(screen.getByText('4')).toBeInTheDocument(); // índices monitorados
    expect(screen.getByText('3.0 MB')).toBeInTheDocument(); // 2 MB + 1 MB presos
    expect(screen.getByText('4.210 leituras')).toBeInTheDocument();
  });

  it('não trata chave primária nem índice único como candidato a remoção', async () => {
    respostas.push(
      { data: [{ captured_at: '2026-12-06T04:20:00.000Z' }], error: null },
      {
        data: [
          linha({ index_name: 'contas_pagar_pkey', is_primary: true }),
          linha({ index_name: 'empresas_cnpj_key', is_unique: true }),
        ],
        error: null,
      }
    );
    renderPanel();

    await vi.waitFor(() => {
      expect(
        screen.getByText('Todos os índices foram usados ao menos uma vez.')
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/nunca usado\(s\)/)).not.toBeInTheDocument();
  });

  it('filtra a lista de candidatos por índice ou tabela', async () => {
    respostas.push(
      { data: [{ captured_at: '2026-12-06T04:20:00.000Z' }], error: null },
      {
        data: [linha(), linha({ index_name: 'idx_nfe_chave', table_name: 'nfe_recebidas' })],
        error: null,
      }
    );
    renderPanel();

    await vi.waitFor(() => {
      expect(screen.getAllByText('idx_nfe_chave').length).toBeGreaterThan(0);
    });

    const secaoCandidatos = () =>
      screen.getByText('Nunca usados (candidatos a remoção)').parentElement as HTMLElement;
    expect(secaoCandidatos()).toHaveTextContent('idx_contas_pagar_vencimento');

    await userEvent.type(screen.getByLabelText('Filtrar índices nunca usados'), 'nfe');

    expect(secaoCandidatos()).toHaveTextContent('idx_nfe_chave');
    expect(secaoCandidatos()).not.toHaveTextContent('idx_contas_pagar_vencimento');
  });

  it('mostra erro amigável quando a leitura falha', async () => {
    respostas.push({ data: null, error: new Error('acesso negado') });
    renderPanel();

    await vi.waitFor(() => {
      expect(screen.getByText('Não foi possível carregar o uso dos índices.')).toBeInTheDocument();
    });
  });

  it('avisa quando ainda não existe retrato capturado', async () => {
    respostas.push({ data: [], error: null });
    renderPanel();

    await vi.waitFor(() => {
      expect(screen.getByText('Nenhum retrato de índice registrado ainda.')).toBeInTheDocument();
    });
  });
});
