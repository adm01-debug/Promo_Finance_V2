import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DrawerDetailsTab } from '../DrawerDetailsTab';
import type { ContaReceberWithRelations } from '../ContasReceberTableRow';
import type { Tables } from '@/integrations/supabase/types';

vi.mock('@/lib/formatters', () => ({
  formatCurrency: (v: number | null | undefined) =>
    v === null || v === undefined
      ? '—'
      : `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  formatDate: (d: Date | string | null | undefined) => {
    if (!d) return '—';
    const dt = typeof d === 'string' ? new Date(`${d.slice(0, 10)}T00:00:00`) : d;
    return dt.toLocaleDateString('pt-BR');
  },
}));

// Este arquivo testa o bloco de acordos do drawer; o dialog tem teste próprio.
vi.mock('@/components/cobranca/ParcelasAcordoDialog', () => ({
  ParcelasAcordoDialog: () => null,
}));

vi.mock('../CalculadoraJurosMulta', () => ({
  CalculadoraJurosMulta: () => <div data-testid="calculadora" />,
}));

const conta = {
  id: 'conta-1',
  cliente_nome: 'Empresa ABC',
  descricao: 'Serviço de consultoria',
  valor: 5000,
  valor_recebido: 0,
  data_vencimento: '2026-01-10',
  status: 'em_acordo',
} as unknown as ContaReceberWithRelations;

const acordo = {
  id: 'acordo-1',
  numero_acordo: 'AC-0001',
  status: 'ativo',
  numero_parcelas: 3,
  valor_total_acordo: 1500,
  data_primeiro_vencimento: '2026-12-10',
} as Tables<'acordos_parcelamento'>;

// O drawer abre o ParcelasAcordoDialog, que usa TanStack Query.
const renderTab = (acordos: Tables<'acordos_parcelamento'>[]) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <DrawerDetailsTab conta={conta} overdueDays={0} boletos={[]} acordos={acordos} />
    </QueryClientProvider>
  );
};

describe('DrawerDetailsTab — acordos de parcelamento', () => {
  it('renderiza o card do acordo com número, parcelas, total e 1º vencimento', () => {
    renderTab([acordo]);

    expect(screen.getByText('Acordos de Parcelamento')).toBeInTheDocument();
    expect(screen.getByText('AC-0001')).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();
    expect(screen.getByText('R$ 1.500,00')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('10/12/2026')).toBeInTheDocument();
  });

  it('não renderiza o bloco de acordos quando a lista está vazia', () => {
    renderTab([]);

    expect(screen.queryByText('Acordos de Parcelamento')).toBeNull();
    expect(screen.queryByText(/AC-0001/)).toBeNull();
  });

  it('rotula status desconhecido sem quebrar', () => {
    renderTab([{ ...acordo, numero_acordo: null, status: 'suspenso' }]);

    expect(screen.getByText('suspenso')).toBeInTheDocument();
    expect(screen.getByText('Acordo sem número')).toBeInTheDocument();
  });
});
