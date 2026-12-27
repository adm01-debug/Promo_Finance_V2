import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const banco = vi.hoisted(() => ({
  papeis: [] as { papel: string }[],
  ausencias: [] as object[],
  rpc: vi.fn(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/integrations/supabase/client', () => {
  const consulta = (linhas: () => unknown[]) => {
    const q: Record<string, unknown> = {
      then: (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: linhas(), error: null }).then(ok),
    };
    for (const m of ['select', 'eq', 'is', 'gte', 'order']) q[m] = () => q;
    return q;
  };
  return {
    supabase: {
      from: (t: string) =>
        consulta(() => (t === 'papeis_alcada_pagamento' ? banco.papeis : banco.ausencias)),
      rpc: banco.rpc,
    },
  };
});

import { MinhaAusenciaCard } from '../MinhaAusenciaCard';
import { todayISOLocal } from '@/lib/formatters';

const tela = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MinhaAusenciaCard />
    </QueryClientProvider>
  );

beforeEach(() => {
  banco.papeis = [{ papel: 'diretora_financeira' }];
  banco.ausencias = [];
  banco.rpc.mockReset().mockResolvedValue({ data: 'id-novo', error: null });
});

describe('MinhaAusenciaCard', () => {
  it('quem não tem papel na alçada não vê o cartão', async () => {
    banco.papeis = [];
    const { container } = tela();
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('marca a ausência com início, fim e motivo', async () => {
    tela();
    expect(await screen.findByText(/dois substitutos também podem liberar/)).toBeInTheDocument();
    const hoje = todayISOLocal();
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: hoje } });
    fireEvent.change(screen.getByLabelText('Motivo (opcional)'), { target: { value: 'consulta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    await waitFor(() =>
      expect(banco.rpc).toHaveBeenCalledWith('marcar_ausencia_alcada', {
        p_inicio: hoje,
        p_fim: hoje,
        p_motivo: 'consulta',
      })
    );
  });

  it('quem voltou antes encerra a ausência', async () => {
    banco.ausencias = [{ id: 'a1', inicio: '2026-01-01', fim: '2099-01-01', motivo: null }];
    tela();
    fireEvent.click(await screen.findByRole('button', { name: 'Já voltei' }));
    await waitFor(() =>
      expect(banco.rpc).toHaveBeenCalledWith('encerrar_ausencia_alcada', { p_id: 'a1' })
    );
  });
});
