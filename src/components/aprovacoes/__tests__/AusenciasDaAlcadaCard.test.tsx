import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const banco = vi.hoisted(() => ({
  pessoas: [] as { user_id: string; nome: string; papeis: string[] }[],
  ausencias: [] as object[],
  liberados: [] as object[],
  chamadas: [] as unknown[][],
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/integrations/supabase/client', () => {
  const consulta = () => {
    const q: Record<string, unknown> = {
      then: (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: banco.ausencias, error: null }).then(ok),
    };
    for (const m of ['select', 'eq', 'is', 'gte', 'order']) q[m] = () => q;
    return q;
  };
  return {
    supabase: {
      from: consulta,
      rpc: (nome: string, dados?: unknown) => {
        if (nome === 'pessoas_da_alcada')
          return Promise.resolve({ data: banco.pessoas, error: null });
        if (nome === 'liberados_pela_dupla')
          return Promise.resolve({ data: banco.liberados, error: null });
        banco.chamadas.push([nome, dados]);
        return Promise.resolve({ data: 'ok', error: null });
      },
    },
  };
});

import { AusenciasDaAlcadaCard } from '../AusenciasDaAlcadaCard';
import { LiberadosPelaDuplaCard } from '../LiberadosPelaDuplaCard';
import { todayISOLocal } from '@/lib/formatters';

const tela = (filho = <AusenciasDaAlcadaCard />) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {filho}
    </QueryClientProvider>
  );
const eu = (...papeis: string[]) => ({ user_id: 'u1', nome: 'Eu', papeis });
const beto = { user_id: 'u2', nome: 'Beto', papeis: ['substituto_diretora'] };
const foraBeto = { id: 'a2', user_id: 'u2', inicio: '2026-01-01', fim: '2099-01-01', motivo: null };

beforeEach(() => {
  banco.pessoas = [eu('diretora_financeira'), beto];
  banco.ausencias = [];
  banco.liberados = [];
  banco.chamadas = [];
});

describe('AusenciasDaAlcadaCard', () => {
  it('quem não tem papel na alçada não vê o cartão', async () => {
    banco.pessoas = [];
    const { container } = tela();
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('marca a própria ausência com início, fim e motivo', async () => {
    tela();
    const hoje = todayISOLocal();
    fireEvent.change(await screen.findByLabelText('Até'), { target: { value: hoje } });
    fireEvent.change(screen.getByLabelText('Motivo (opcional)'), { target: { value: 'consulta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    await waitFor(() =>
      expect(banco.chamadas).toEqual([
        [
          'marcar_ausencia_alcada',
          { p_inicio: hoje, p_fim: hoje, p_motivo: 'consulta', p_user_id: undefined },
        ],
      ])
    );
  });

  it('titular e reserva escolhem a pessoa; substituto, não', async () => {
    const titular = tela();
    expect(await screen.findByRole('combobox', { name: 'Quem' })).toBeInTheDocument();
    titular.unmount();
    banco.pessoas = [eu('substituto_reserva'), beto];
    const reserva = tela();
    expect(await screen.findByRole('combobox', { name: 'Quem' })).toBeInTheDocument();
    reserva.unmount();
    banco.pessoas = [eu('analista_financeiro', 'substituto_diretora'), beto];
    tela();
    expect(await screen.findByLabelText('Até')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Quem' })).not.toBeInTheDocument();
  });

  it('o titular encerra a ausência de outra pessoa; o substituto só vê', async () => {
    banco.ausencias = [foraBeto];
    const titular = tela();
    fireEvent.click(await screen.findByRole('button', { name: 'Já voltou' }));
    await waitFor(() =>
      expect(banco.chamadas).toEqual([['encerrar_ausencia_alcada', { p_id: 'a2' }]])
    );
    titular.unmount();
    banco.pessoas = [eu('substituto_diretora'), beto];
    tela();
    expect(await screen.findByText(/^Beto: de/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Já voltou' })).not.toBeInTheDocument();
  });

  it('quem foi marcado como fora por outra pessoa vê quem marcou e desmente', async () => {
    banco.ausencias = [{ ...foraBeto, id: 'a9', user_id: 'u1', registrada_por: 'u2' }];
    tela();
    expect(await screen.findByText(/^Você: de .*Marcado por Beto$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Estou em serviço' }));
    await waitFor(() =>
      expect(banco.chamadas).toEqual([['encerrar_ausencia_alcada', { p_id: 'a9' }]])
    );
  });
});

describe('LiberadosPelaDuplaCard', () => {
  it('sem nada liberado, não aparece', async () => {
    const { container } = tela(<LiberadosPelaDuplaCard />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('mostra quem assinou, quando sai, e cancela com motivo', async () => {
    banco.liberados = [
      {
        conta_pagar_id: 'c1',
        descricao: 'NF 1',
        fornecedor_nome: 'XBZ',
        valor: 25000,
        assinaram: 'Ana e Beto',
        libera_em: '2026-12-27T21:12:00Z',
      },
    ];
    tela(<LiberadosPelaDuplaCard />);
    expect(
      await screen.findByText(/Assinaram Ana e Beto\. Sai depois de 27\/12\/2026/)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar liberação' }));
    fireEvent.change(screen.getByLabelText('Motivo do cancelamento'), {
      target: { value: 'não era para pagar' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() =>
      expect(banco.chamadas).toEqual([
        ['cancelar_liberacao_dupla', { p_conta_pagar_id: 'c1', p_motivo: 'não era para pagar' }],
      ])
    );
  });
});
