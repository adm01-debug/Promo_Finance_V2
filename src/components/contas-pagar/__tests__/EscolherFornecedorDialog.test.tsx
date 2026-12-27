import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom, mockRpc } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockRpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom, rpc: mockRpc } }));
vi.mock('@/hooks/useDebounce', () => ({ useDebounce: <T,>(v: T) => v }));

import { EscolherFornecedorDialog } from '../EscolherFornecedorDialog';

const locais = (linhas: unknown[]) => {
  const q = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data: linhas, error: null }),
  };
  mockFrom.mockReturnValue(q);
  return q;
};

const abrir = (nomeSugerido = 'Tintas') => {
  const onEscolher = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EscolherFornecedorDialog
        open
        onOpenChange={() => {}}
        empresaId="e1"
        nomeSugerido={nomeSugerido}
        documentoSugerido="12.345.678/0001-95"
        onEscolher={onEscolher}
      />
    </QueryClientProvider>
  );
  return onEscolher;
};

describe('EscolherFornecedorDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('escolhe do Singu: o banco devolve o fornecedor que a conta usa', async () => {
    locais([]);
    mockRpc.mockImplementation((fn: string) =>
      Promise.resolve(
        fn === 'usar_fornecedor_do_singu'
          ? { data: 'f-novo', error: null }
          : {
              data: {
                recebido: true,
                itens: [
                  {
                    singu_empresa_id: 's1',
                    nome: 'Tintas Aurora',
                    documento: '1',
                    cidade: null,
                    estado: 'SP',
                  },
                ],
              },
              error: null,
            }
      )
    );
    const onEscolher = abrir();

    await userEvent.click(await screen.findByRole('button', { name: /Tintas Aurora/ }));
    expect(mockRpc).toHaveBeenCalledWith('usar_fornecedor_do_singu', {
      p_empresa_id: 'e1',
      p_singu_empresa_id: 's1',
    });
    expect(onEscolher).toHaveBeenCalledWith({ id: 'f-novo', nome: 'Tintas Aurora' });
  });

  it('não repete quem já é usado no Finance com o mesmo CNPJ', async () => {
    locais([{ id: 'f1', razao_social: 'Tintas Boa Vista', cnpj: '33.000.167/0001-01' }]);
    mockRpc.mockResolvedValue({
      data: {
        recebido: true,
        itens: [
          {
            singu_empresa_id: 's1',
            nome: 'Tintas BV',
            documento: '33000167000101',
            cidade: null,
            estado: null,
          },
        ],
      },
      error: null,
    });
    abrir();

    expect(await screen.findByRole('button', { name: /Tintas Boa Vista/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tintas BV/ })).not.toBeInTheDocument();
  });

  it('avisa quando a lista do Singu não chegou e leva para o pedido de cadastro', async () => {
    locais([]);
    mockRpc.mockResolvedValue({ data: { recebido: false, itens: [] }, error: null });
    abrir('Gráfica Nova');

    expect(await screen.findByText(/ainda não chegou ao Finance/)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Pedir cadastro no Singu/ });
    expect(link).toHaveAttribute(
      'href',
      'https://singu-v2.vercel.app/empresas?novo=1&papel=fornecedor&nome=Gr%C3%A1fica+Nova&cnpj=12345678000195'
    );
  });

  it('limpa os sinais que mudariam o filtro da busca', async () => {
    const q = locais([]);
    mockRpc.mockResolvedValue({ data: { recebido: true, itens: [] }, error: null });
    abrir('a",id.gt.0,(x');

    expect(await screen.findByText('Nenhum fornecedor com esse nome.')).toBeInTheDocument();
    expect(q.or).toHaveBeenCalledWith(
      expect.stringContaining('razao_social.ilike."%a  id.gt.0  x%"')
    );
  });
});
