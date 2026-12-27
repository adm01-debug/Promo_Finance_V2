/**
 * N-157: o painel do funil (p50/p75 e taxa de conclusão por tarefa) agrega os
 * eventos de `frontend_performance_logs` no cliente — sem view nova, sem DDL.
 * O teste trava a conta: `iniciar` conta tentativa, `concluir` conta tempo,
 * `abandonar` entra no denominador da taxa.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const fromMock = vi.fn();
const resposta = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...args: unknown[]) => fromMock(...args) },
}));

import { FunilTarefasPanel } from '../FunilTarefasPanel';
import { percentil, resumirFunil } from '@/hooks/useViews';

function encadeamento() {
  const builder: Record<string, unknown> = {};
  for (const metodo of ['select', 'eq', 'gte', 'order', 'limit']) builder[metodo] = () => builder;
  builder.then = (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) =>
    Promise.resolve(resposta()).then(ok, fail);
  return builder;
}

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FunilTarefasPanel />
    </QueryClientProvider>
  );
}

describe('percentil', () => {
  it('devolve null sem amostra e o próprio valor com uma amostra', () => {
    expect(percentil([], 0.5)).toBeNull();
    expect(percentil([42], 0.75)).toBe(42);
  });

  it('interpola linearmente entre os vizinhos', () => {
    expect(percentil([10, 20, 30, 40, 50], 0.5)).toBe(30);
    expect(percentil([10, 20], 0.75)).toBe(18);
  });
});

describe('resumirFunil', () => {
  it('conta iniciadas, concluídas, abandonadas e a taxa por tarefa', () => {
    const resumo = resumirFunil([
      { rating: 'conta_pagar_nova', navigation_type: 'iniciar', value: 0 },
      { rating: 'conta_pagar_nova', navigation_type: 'iniciar', value: 0 },
      { rating: 'conta_pagar_nova', navigation_type: 'concluir', value: 2000 },
      { rating: 'conta_pagar_nova', navigation_type: 'concluir', value: 4000 },
      { rating: 'conta_pagar_nova', navigation_type: 'abandonar', value: 1000 },
      { rating: 'aprovacao', navigation_type: 'iniciar', value: 0 },
      { rating: 'aprovacao', navigation_type: 'abandonar', value: 500 },
    ]);

    const pagar = resumo.find((r) => r.tarefa === 'conta_pagar_nova');
    expect(pagar).toMatchObject({
      iniciadas: 2,
      concluidas: 2,
      abandonadas: 1,
      p50Ms: 3000,
      p75Ms: 3500,
    });
    expect(Math.round(pagar?.taxaConclusao ?? 0)).toBe(67);

    const aprovar = resumo.find((r) => r.tarefa === 'aprovacao');
    expect(aprovar).toMatchObject({
      iniciadas: 1,
      concluidas: 0,
      abandonadas: 1,
      taxaConclusao: 0,
    });
    expect(aprovar?.p50Ms).toBeNull();
  });

  it('ignora linhas sem tarefa e ordena pela quantidade de inícios', () => {
    const resumo = resumirFunil([
      { rating: null, navigation_type: 'iniciar', value: 0 },
      { rating: 'conciliacao', navigation_type: 'iniciar', value: 0 },
      { rating: 'conciliacao', navigation_type: 'iniciar', value: 0 },
      { rating: 'aprovacao', navigation_type: 'iniciar', value: 0 },
    ]);
    expect(resumo.map((r) => r.tarefa)).toEqual(['conciliacao', 'aprovacao']);
  });
});

describe('FunilTarefasPanel', () => {
  beforeEach(() => {
    fromMock.mockReset().mockReturnValue(encadeamento());
    resposta.mockReset();
  });

  it('lê apenas os eventos de funil da tabela de telemetria', async () => {
    resposta.mockReturnValue({
      data: [
        { rating: 'conta_receber_nova', navigation_type: 'iniciar', value: 0 },
        { rating: 'conta_receber_nova', navigation_type: 'concluir', value: 5000 },
      ],
      error: null,
    });
    renderizar();

    expect(await screen.findByText('Lançar conta a receber')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    // p50 e p75 da mesma amostra caem no mesmo valor: duas células.
    expect(screen.getAllByText('5s')).toHaveLength(2);
    expect(fromMock).toHaveBeenCalledWith('frontend_performance_logs');
  });

  it('mostra estado vazio explicativo quando o funil ainda não tem eventos', async () => {
    resposta.mockReturnValue({ data: [], error: null });
    renderizar();
    await waitFor(() =>
      expect(screen.getByText(/Sem eventos de funil ainda/i)).toBeInTheDocument()
    );
  });
});
