import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { DrawerDetailsTab } from '../DrawerDetailsTab';
import type { ContaReceberWithRelations } from '../ContasReceberTableRow';
import type { Tables } from '@/integrations/supabase/types';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

afterEach(cleanup);

const conta = {
  id: 'conta-1',
  valor: 1500,
  data_vencimento: '2026-12-01',
  status: 'pendente',
  numero_documento: 'NF-1',
  chave_pix: null,
  centros_custo: null,
  contas_bancarias: null,
  observacoes: null,
  numero_parcela_atual: null,
  total_parcelas: null,
} as unknown as ContaReceberWithRelations;

const acordo = {
  id: 'ac-1',
  numero_acordo: 'AC-0001',
  status: 'ativo',
  numero_parcelas: 3,
  valor_parcela: 500,
  valor_total_acordo: 1500,
  data_primeiro_vencimento: '2026-12-10',
  contas_receber_ids: ['conta-1'],
} as unknown as Tables<'acordos_parcelamento'>;

describe('DrawerDetailsTab — acordos vinculados (etapa 147)', () => {
  it('mostra o acordo que suspende a cobrança da conta', () => {
    render(<DrawerDetailsTab conta={conta} overdueDays={0} boletos={[]} acordos={[acordo]} />);

    expect(screen.getByText('Acordos de parcelamento')).toBeInTheDocument();
    expect(screen.getByText('AC-0001')).toBeInTheDocument();
    expect(screen.getByText('ativo')).toBeInTheDocument();
  });

  it('não renderiza a seção quando a conta não tem acordo', () => {
    render(<DrawerDetailsTab conta={conta} overdueDays={0} boletos={[]} acordos={[]} />);

    expect(screen.queryByText('Acordos de parcelamento')).toBeNull();
  });
});
