import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { PendenciasConciliacaoCard } from '../PendenciasConciliacaoCard';

const rpcMock = vi.fn();
const contagens = { transacoes_bancarias: 0, alertas: 0 };
let papel: string | null = 'admin';

vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: { rpc: (...args: unknown[]) => rpcMock(...args) },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: keyof typeof contagens) => {
      const resultado = { count: contagens[tabela] ?? 0, error: null };
      const builder: Record<string, unknown> = {};
      for (const metodo of ['select', 'eq', 'is', 'lt']) {
        builder[metodo] = () => builder;
      }
      builder.then = (resolve: (valor: unknown) => unknown) =>
        Promise.resolve(resultado).then(resolve);
      return builder;
    },
  },
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ role: papel, roleAtual: papel, currentEmpresaId: 'empresa-1' }),
}));

vi.mock('@/contexts/useEmpresaScope', () => ({
  useEmpresaScope: () => ({ currentEmpresaId: 'empresa-1' }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PendenciasConciliacaoCard />
    </QueryClientProvider>
  );
}

describe('PendenciasConciliacaoCard', () => {
  beforeEach(() => {
    rpcMock.mockReset();
    contagens.transacoes_bancarias = 0;
    contagens.alertas = 0;
    papel = 'admin';
  });

  it('não ocupa espaço quando não há pendência antiga', async () => {
    const { container } = renderCard();
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('mostra a contagem e avisa que ninguém foi alertado ainda', async () => {
    contagens.transacoes_bancarias = 10;
    renderCard();

    await vi.waitFor(() =>
      expect(
        screen.getByText(/10 transações importadas estão sem conciliar há mais de 7 dias/)
      ).toBeInTheDocument()
    );
    expect(screen.getByText(/ninguém foi avisado ainda/)).toBeInTheDocument();
  });

  it('gera os alertas pela RPC com o prazo canônico', async () => {
    contagens.transacoes_bancarias = 10;
    contagens.alertas = 4;
    rpcMock.mockResolvedValueOnce({ data: 30, error: null });
    renderCard();

    const botao = await screen.findByRole('button', { name: /Avisar a equipe agora/ });
    await userEvent.click(botao);

    await vi.waitFor(() =>
      expect(rpcMock).toHaveBeenCalledWith('gerar_alertas_pendencias_conciliacao', {
        p_dias_limite: 7,
      })
    );
    expect(screen.getByText(/4 alerta\(s\) já aberto\(s\) para a equipe/)).toBeInTheDocument();
  });

  it('não oferece o botão para papel sem alçada', async () => {
    contagens.transacoes_bancarias = 10;
    papel = 'visualizador';
    renderCard();

    await vi.waitFor(() =>
      expect(screen.getByText(/10 transações importadas/)).toBeInTheDocument()
    );
    expect(screen.queryByRole('button', { name: /Avisar a equipe agora/ })).toBeNull();
  });
});
