import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NovaContaDialog } from '@/components/contas-bancarias/NovaContaDialog';

const { update, eq } = vi.hoisted(() => ({ update: vi.fn(), eq: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      update: (payload: unknown) => {
        update(payload);
        return {
          eq: (coluna: string, valor: string) => {
            eq(coluna, valor);
            return { select: () => ({ single: async () => ({ data: {}, error: null }) }) };
          },
        };
      },
    }),
  },
}));

const conta = {
  id: 'conta-1',
  empresa_id: 'emp-1',
  banco: 'Itaú',
  codigo_banco: '341',
  agencia: '1234',
  conta: '55555-0',
  tipo_conta: 'corrente',
  saldo_atual: 900,
};

describe('edição de conta bancária', () => {
  beforeEach(() => vi.clearAllMocks());

  it('abre preenchido e grava só os dados cadastrais, nunca saldo ou empresa', async () => {
    const fechar = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NovaContaDialog
          open
          onOpenChange={fechar}
          empresas={[]}
          bancos={['Itaú']}
          contaEmEdicao={conta as never}
        />
      </QueryClientProvider>
    );

    expect(screen.queryByLabelText('Saldo Inicial')).toBeNull();
    expect(screen.queryByLabelText('Empresa (Tenant CNPJ)')).toBeNull();
    fireEvent.change(screen.getByLabelText('Agência'), { target: { value: '9999' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar Alterações' }));

    await waitFor(() => expect(fechar).toHaveBeenCalledWith(false));
    expect(eq).toHaveBeenCalledWith('id', 'conta-1');
    const payload = update.mock.calls[0]![0] as Record<string, unknown>;
    expect(payload).toMatchObject({
      banco: 'Itaú',
      codigo_banco: '341',
      agencia: '9999',
      conta: '55555-0',
      tipo_conta: 'corrente',
    });
    for (const chave of ['saldo_atual', 'saldo_inicial', 'saldo_disponivel', 'empresa_id']) {
      expect(payload).not.toHaveProperty(chave);
    }
  });
});
