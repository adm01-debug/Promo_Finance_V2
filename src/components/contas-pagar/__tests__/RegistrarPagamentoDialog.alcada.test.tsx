/**
 * Revisao da PR #400 (Codex P2): a alcada consultada tem que ser a da empresa
 * do TITULO. Com o dialogo aberto num titulo da empresa A e a empresa atual
 * trocada para B em outra aba (listener de `storage` em
 * useGlobalFinancialFilter), a consulta passava a usar a alcada de B: com
 * limite de 5.000 em A e 50.000 em B, um titulo de 10.000 de A seria pago sem
 * aprovacao.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockUseConfig, mockFrom, mockRpc, mockSolicitar } = vi.hoisted(() => ({
  mockUseConfig: vi.fn(),
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
  mockSolicitar: vi.fn(),
}));

vi.mock('@/hooks/useAprovacoes', () => ({
  useConfiguracaoAprovacao: (empresaId?: string) => mockUseConfig(empresaId),
  useCriarSolicitacaoAprovacao: () => ({ mutate: mockSolicitar, isPending: false }),
}));
vi.mock('@/hooks/useContasBancarias', () => ({ useContasBancarias: () => ({ data: [] }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom, rpc: mockRpc, auth: { getUser: vi.fn() } },
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { RegistrarPagamentoDialog } from '../RegistrarPagamentoDialog';

const wrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
};

/** Resposta do banco para uma conta pequena, sem nada pendente. */
const situacao = (over: Record<string, unknown>) => ({
  exige: false,
  liberada: null,
  cadastro: 'ok',
  valor_na_alcada: 0,
  limite_analista: 5000,
  ...over,
});

const conta = {
  id: 'c1',
  empresa_id: 'empresa-A',
  fornecedor_nome: 'Fornecedor',
  descricao: 'Titulo de 10.000',
  valor: 10000,
  valor_pago: null,
  data_vencimento: '2026-12-01',
  status: 'pendente',
};

describe('RegistrarPagamentoDialog — empresa da alcada', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseConfig.mockReturnValue({ data: null });
    mockRpc.mockResolvedValue({ data: situacao({}), error: null });
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    });
  });

  it('consulta a alcada da empresa do titulo, nao a do filtro global', () => {
    const Wrapper = wrapper();
    render(
      <Wrapper>
        <RegistrarPagamentoDialog
          conta={conta}
          open
          onOpenChange={() => {}}
          empresaId="empresa-B"
        />
      </Wrapper>
    );

    expect(mockUseConfig).toHaveBeenCalledWith('empresa-A');
    expect(mockUseConfig).not.toHaveBeenCalledWith('empresa-B');
  });

  it('conta de fornecedor abaixo da faixa também pede aprovação', async () => {
    mockUseConfig.mockReturnValue({
      data: { ativo: true, valor_minimo_aprovacao: 5000 },
      isPending: false,
      isError: false,
    });
    const Wrapper = wrapper();
    render(
      <Wrapper>
        <RegistrarPagamentoDialog
          conta={{ ...conta, valor: 900, fornecedor_id: 'f1' }}
          open
          onOpenChange={() => {}}
        />
      </Wrapper>
    );

    expect(
      await screen.findByText('Solicitar Aprovação', {}, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/sempre passa pela alçada/)).toBeInTheDocument();
    expect(screen.queryByText('Confirmar Pagamento')).not.toBeInTheDocument();
  });

  it('parcela que espera a mercadoria: diz o motivo e não deixa pagar', async () => {
    mockUseConfig.mockReturnValue({ data: { ativo: false }, isPending: false, isError: false });
    const parcela = { gatilho: 'triagem_aprovada', liberacao_status: 'aguardando_gatilho' };
    mockFrom.mockImplementation((tabela: string) => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data:
          tabela === 'pagamento_solicitado_parcelas'
            ? { ...parcela, pendencias: ['chave_pix_validada_ausente', 'compra_incompleta'] }
            : null,
        error: null,
      }),
    }));
    const Wrapper = wrapper();
    render(
      <Wrapper>
        <RegistrarPagamentoDialog conta={conta} open onOpenChange={() => {}} />
      </Wrapper>
    );

    expect(await screen.findByText('Esta parcela ainda não pode ser paga')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Ainda faltam peças. O saldo sai quando toda a mercadoria comprada for aprovada na triagem.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar Pagamento' })).toBeDisabled();
  });

  it('registro legado sem empresa_id cai no filtro global', () => {
    const Wrapper = wrapper();
    render(
      <Wrapper>
        <RegistrarPagamentoDialog
          conta={{ ...conta, empresa_id: null }}
          open
          onOpenChange={() => {}}
          empresaId="empresa-B"
        />
      </Wrapper>
    );

    expect(mockUseConfig).toHaveBeenCalledWith('empresa-B');
  });

  describe('conta de fornecedor já aprovada: o banco diz se a aprovação ainda vale', () => {
    const abrirAprovada = () => {
      mockUseConfig.mockReturnValue({
        data: { ativo: true, valor_minimo_aprovacao: 5000 },
        isPending: false,
        isError: false,
      });
      mockFrom.mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: { status: 'aprovado' }, error: null }),
      });
      const Wrapper = wrapper();
      render(
        <Wrapper>
          <RegistrarPagamentoDialog
            conta={{ ...conta, valor: 3000, fornecedor_id: 'f1' }}
            open
            onOpenChange={() => {}}
          />
        </Wrapper>
      );
    };

    it('ainda vale: Confirmar liberado', async () => {
      mockRpc.mockResolvedValue({ data: situacao({ exige: true, liberada: true }), error: null });
      abrirAprovada();

      expect(await screen.findByText('Pagamento Aprovado')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Confirmar Pagamento' })).toBeEnabled();
      expect(mockRpc).toHaveBeenCalledWith(
        'situacao_aprovacao_conta',
        expect.objectContaining({ p_conta_pagar_id: 'c1' })
      );
    });

    it('liberado pela dupla, dentro do prazo: não paga nem pede de novo', async () => {
      const em = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
      mockRpc.mockResolvedValue({
        data: situacao({ exige: true, liberada: false, libera_em: em }),
        error: null,
      });
      abrirAprovada();

      expect(await screen.findByText('Liberado, à espera do prazo')).toBeInTheDocument();
      expect(screen.getByText(/^Sai depois de/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Confirmar Pagamento' })).toBeDisabled();
      expect(screen.queryByRole('button', { name: /Solicitar Aprovação/ })).not.toBeInTheDocument();
    });

    it('quem pediu não paga: botão travado e o motivo na tela', async () => {
      mockRpc.mockResolvedValue({
        data: situacao({ exige: true, liberada: true, eu_pedi: true }),
        error: null,
      });
      abrirAprovada();

      expect(await screen.findByTestId('quem-assina')).toHaveTextContent(
        'outra pessoa aprova e paga'
      );
      expect(screen.getByRole('button', { name: 'Confirmar Pagamento' })).toBeDisabled();
    });

    it('a soma do dia passou do limite: explica e oferece novo pedido', async () => {
      mockRpc.mockResolvedValue({ data: situacao({ exige: true, liberada: false }), error: null });
      abrirAprovada();

      const pedir = await screen.findByRole('button', { name: /Solicitar Aprovação/ });
      expect(screen.getByText('A aprovação não cobre mais este pagamento')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Confirmar Pagamento' })).not.toBeInTheDocument();
      await userEvent.click(pedir);
      expect(mockSolicitar).toHaveBeenCalledWith(
        expect.objectContaining({ contaPagarId: 'c1' }),
        expect.anything()
      );
    });

    it('consulta falhou: não paga nem pede de novo, só tenta outra vez', async () => {
      mockRpc.mockResolvedValue({ data: null, error: { message: 'falhou' } });
      abrirAprovada();

      expect(await screen.findByRole('button', { name: 'Tentar novamente' })).toBeEnabled();
      expect(screen.queryByRole('button', { name: 'Confirmar Pagamento' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Solicitar Aprovação/ })).not.toBeInTheDocument();
    });
  });

  describe('conta sem fornecedor cadastrado', () => {
    const abrirSemCadastro = (resposta: Record<string, unknown>) => {
      mockUseConfig.mockReturnValue({
        data: { ativo: true, valor_minimo_aprovacao: 5000 },
        isPending: false,
        isError: false,
      });
      mockRpc.mockResolvedValue({ data: situacao(resposta), error: null });
      const Wrapper = wrapper();
      render(
        <Wrapper>
          <RegistrarPagamentoDialog
            conta={{ ...conta, valor: 4900, fornecedor_id: null }}
            open
            onOpenChange={() => {}}
          />
        </Wrapper>
      );
    };

    it('avisa e deixa pagar', async () => {
      abrirSemCadastro({ cadastro: 'avisar' });

      expect(await screen.findByText('Fornecedor sem cadastro')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Escolher fornecedor' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Confirmar Pagamento' })).toBeEnabled();
    });

    it.each([
      ['avisar', /até R\$ 5\.000 aprova o analista/],
      ['isento', /até R\$ 5\.000 aprova o analista/],
      ['ok', /até R\$ 5\.000 aprova o analista/],
    ] as const)(
      'abaixo do limite, situação %s: diz por que pede aprovação',
      async (cadastro, texto) => {
        abrirSemCadastro({ cadastro, exige: true, liberada: false, valor_na_alcada: 900 });

        expect(
          await screen.findByRole('button', { name: /Solicitar Aprovação/ }, { timeout: 5000 })
        ).toBeEnabled();
        expect(screen.getByText(texto)).toBeInTheDocument();
      }
    );

    it('com o bloqueio ligado, não paga', async () => {
      abrirSemCadastro({ cadastro: 'bloquear' });

      expect(await screen.findByText(/só sai para fornecedor cadastrado/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Confirmar Pagamento' })).toBeDisabled();
    });

    it('categoria dispensada não mostra aviso', async () => {
      abrirSemCadastro({ cadastro: 'isento' });

      expect(await screen.findByRole('button', { name: 'Confirmar Pagamento' })).toBeEnabled();
      expect(screen.queryByText('Fornecedor sem cadastro')).not.toBeInTheDocument();
    });

    it('a soma do dia passou do limite: explica o valor e pede aprovação', async () => {
      abrirSemCadastro({
        cadastro: 'avisar',
        exige: true,
        liberada: false,
        valor_na_alcada: 9800,
      });

      expect(await screen.findByRole('button', { name: /Solicitar Aprovação/ })).toBeEnabled();
      expect(screen.getByText(/9\.800,00/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Confirmar Pagamento' })).not.toBeInTheDocument();
    });
  });

  describe('alcada nao lida bloqueia o pagamento', () => {
    const abrir = () => {
      const Wrapper = wrapper();
      return render(
        <Wrapper>
          <RegistrarPagamentoDialog
            conta={conta}
            open
            onOpenChange={() => {}}
            empresaId="empresa-A"
          />
        </Wrapper>
      );
    };

    it('carregando: nao oferece Confirmar nem Solicitar, e avisa que esta verificando', () => {
      mockUseConfig.mockReturnValue({ data: undefined, isPending: true, isError: false });
      abrir();

      const btn = screen.getByRole('button', { name: /Verificando alçada/ });
      expect(btn).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Confirmar Pagamento' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Solicitar Aprovação/ })).not.toBeInTheDocument();
    });

    it('erro: oferece nova tentativa e refaz a consulta da alcada', async () => {
      const refetch = vi.fn();
      mockUseConfig.mockReturnValue({
        data: undefined,
        isPending: false,
        isError: true,
        refetch,
      });
      abrir();

      const btn = screen.getByRole('button', { name: 'Tentar novamente' });
      expect(screen.queryByRole('button', { name: 'Confirmar Pagamento' })).not.toBeInTheDocument();
      await userEvent.click(btn);
      expect(refetch).toHaveBeenCalledTimes(1);
    });

    it('alcada lida e titulo acima da faixa: pede aprovacao', async () => {
      mockUseConfig.mockReturnValue({
        data: { ativo: true, valor_minimo_aprovacao: 5000 },
        isPending: false,
        isError: false,
      });
      abrir();

      expect(await screen.findByRole('button', { name: /Solicitar Aprovação/ })).toBeEnabled();
    });

    it('alcada lida e sem workflow ativo: Confirmar liberado', async () => {
      mockUseConfig.mockReturnValue({ data: null, isPending: false, isError: false });
      abrir();

      expect(await screen.findByRole('button', { name: 'Confirmar Pagamento' })).toBeEnabled();
    });
  });
});
