/**
 * `public.slow_query_alerts` recebia captura de hora em hora (8.948 linhas) e
 * nenhuma tela lia. O painel mostra a captura mais recente e conta as críticas.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SlowQueryAlertsPanel } from '../SlowQueryAlertsPanel';

interface Registro {
  select?: string;
  opcoes?: { count?: string; head?: boolean };
  eq: Record<string, unknown>;
  gte: Record<string, unknown>;
}

const mocks = vi.hoisted(() => ({
  ultima: [{ captured_at: '2026-12-07T01:00:00.575Z' }] as unknown[],
  consultas: [] as unknown[],
  criticas: 0,
  erro: null as { message: string } | null,
  registros: [] as Array<{
    select?: string;
    opcoes?: { count?: string; head?: boolean };
    eq: Record<string, unknown>;
    gte: Record<string, unknown>;
  }>,
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder = () => {
    const registro: Registro = { eq: {}, gte: {} };
    mocks.registros.push(registro);
    const resolver = () => {
      if (mocks.erro) return { data: null, error: mocks.erro, count: null };
      if (registro.select === 'captured_at') return { data: mocks.ultima, error: null };
      if (registro.opcoes?.head) return { data: null, error: null, count: mocks.criticas };
      return { data: mocks.consultas, error: null };
    };
    const b = {
      select: (cols: string, opcoes?: Registro['opcoes']) => {
        registro.select = cols;
        registro.opcoes = opcoes;
        return b;
      },
      eq: (col: string, val: unknown) => {
        registro.eq[col] = val;
        return b;
      },
      gte: (col: string, val: unknown) => {
        registro.gte[col] = val;
        return b;
      },
      order: () => b,
      limit: () => b,
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
        Promise.resolve(resolver()).then(ok, ko),
    };
    return b;
  };
  return { supabase: { from: () => builder() } };
});

const linha = (over: Record<string, unknown>) => ({
  id: 'q1',
  queryid: 1,
  query_normalized: 'SELECT 1',
  calls: 10,
  mean_exec_ms: 100,
  total_exec_ms: 1000,
  max_exec_ms: 200,
  rows_returned: 1,
  severity: 'info',
  captured_at: '2026-12-07T01:00:00.575Z',
  ...over,
});

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SlowQueryAlertsPanel />
    </QueryClientProvider>
  );
}

describe('SlowQueryAlertsPanel', () => {
  beforeEach(() => {
    mocks.ultima = [{ captured_at: '2026-12-07T01:00:00.575Z' }];
    mocks.consultas = [];
    mocks.criticas = 0;
    mocks.erro = null;
    mocks.registros = [];
  });

  it('lê a captura mais recente e conta só as críticas da janela', async () => {
    mocks.consultas = [linha({})];
    mocks.criticas = 1179;
    renderizar();

    expect(await screen.findByText('1.179')).toBeInTheDocument();

    const atuais = mocks.registros.find((r) => r.eq.captured_at);
    expect(atuais?.eq.captured_at).toBe('2026-12-07T01:00:00.575Z');

    const contagem = mocks.registros.find((r) => r.opcoes?.head);
    expect(contagem?.eq.severity).toBe('critical');
    expect(contagem?.gte.captured_at).toEqual(expect.any(String));
  });

  it('mostra severidade, duração formatada e texto da consulta', async () => {
    mocks.consultas = [
      linha({
        id: 'q-critica',
        severity: 'critical',
        mean_exec_ms: 12894,
        max_exec_ms: 36248,
        calls: 66,
        query_normalized: 'SELECT public.watch_cron_failures($1,$2)',
      }),
    ];
    renderizar();

    expect(await screen.findByText(/watch_cron_failures/)).toBeInTheDocument();
    expect(screen.getAllByText('Crítica').length).toBeGreaterThan(0);
    expect(screen.getByText(/média 12,9 s · máx 36,2 s/)).toBeInTheDocument();
  });

  it('filtra por severidade e por texto', async () => {
    mocks.consultas = [
      linha({ id: 'a', severity: 'critical', query_normalized: 'SELECT alfa FROM tabela_a' }),
      linha({ id: 'b', severity: 'info', query_normalized: 'SELECT beta FROM tabela_b' }),
    ];
    renderizar();
    expect(await screen.findByText(/tabela_a/)).toBeInTheDocument();
    expect(screen.getByText(/tabela_b/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Críticas' }));
    expect(screen.getByText(/tabela_a/)).toBeInTheDocument();
    expect(screen.queryByText(/tabela_b/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Todas' }));
    fireEvent.change(screen.getByLabelText('Filtrar consultas lentas'), {
      target: { value: 'tabela_b' },
    });
    expect(screen.queryByText(/tabela_a/)).not.toBeInTheDocument();
    expect(screen.getByText(/tabela_b/)).toBeInTheDocument();
  });

  it('avisa quando ainda não existe nenhuma captura', async () => {
    mocks.ultima = [];
    renderizar();
    expect(await screen.findByText(/Nenhuma captura ainda/)).toBeInTheDocument();
    await waitFor(() => expect(mocks.registros.length).toBe(1));
  });

  it('expõe o erro de leitura em vez de fingir tela vazia', async () => {
    mocks.erro = { message: 'permission denied for table slow_query_alerts' };
    renderizar();
    expect(
      await screen.findByText(/permission denied for table slow_query_alerts/)
    ).toBeInTheDocument();
  });
});
