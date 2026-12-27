import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const { insert } = vi.hoisted(() => ({ insert: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => ({ insert }) },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useFinancialData', () => ({
  useClientes: () => ({}),
  useCentrosCusto: () => ({}),
  useContasBancarias: () => ({}),
  useEmpresas: () => ({}),
}));
vi.mock('@/hooks/useVendedores', () => ({ useVendedoresAtivos: () => ({}) }));
vi.mock('@/hooks/useCategorias', () => ({ useCategorias: () => ({ categoriasReceita: [] }) }));
vi.mock('@/hooks/useConfetti', () => ({ useConfetti: () => ({ celebrateReceipt: vi.fn() }) }));
vi.mock('@/lib/sound-feedback', () => ({ sounds: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/navigation/unsaved-guard-context', () => ({
  useUnsavedChangesGuard: vi.fn(),
}));
vi.mock('@/hooks/useRascunhoFormulario', () => ({
  useRascunhoFormulario: () => ({
    rascunhoEm: null,
    recuperar: vi.fn(),
    descartar: vi.fn(),
    limpar: vi.fn(),
  }),
}));
vi.mock('../ContaReceberFormFields', () => ({
  ContaReceberFormFields: ({
    form,
  }: {
    form: { setValue: (campo: string, valor: unknown) => void };
  }) => {
    useEffect(() => {
      form.setValue('cliente_nome', 'Cliente Teste');
      form.setValue('descricao', 'Venda parcelada');
      form.setValue('valor', 100);
      form.setValue('data_vencimento', '2027-01-31');
      form.setValue('empresa_id', 'emp-1');
      form.setValue('parcelado', true);
      form.setValue('numero_parcelas', 4);
    });
    return null;
  },
}));

import { ContaReceberForm } from '../ContaReceberForm';

describe('ContaReceberForm parcelado', () => {
  it('parcela de dia 31 não pula fevereiro', async () => {
    insert.mockResolvedValue({ error: null });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <ContaReceberForm open onOpenChange={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const formulario = screen.getByRole('dialog').querySelector('form');
    if (!formulario) throw new Error('formulário não renderizou');
    fireEvent.submit(formulario);

    await waitFor(() => expect(insert).toHaveBeenCalled());
    const linhas = insert.mock.calls[0][0] as { data_vencimento: string; valor: number }[];
    expect(linhas.map((l) => l.data_vencimento)).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ]);
    expect(linhas.reduce((soma, l) => soma + l.valor, 0)).toBe(100);
  });
});
