/**
 * O vigia (`monitor-health`) já gravava alertas de cron/webhook, mas nenhuma
 * tela mostrava. Este teste cobre o painel: lista, estado vazio e erro de RLS.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { VigiaSaudePanel } from '../VigiaSaudePanel';

const mocks = vi.hoisted(() => ({
  resposta: { data: [] as unknown[], error: null as { message: string } | null },
  chamadas: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder = () => {
    const registro: Record<string, unknown> = {};
    const b = {
      select: (cols: string) => {
        registro.select = cols;
        return b;
      },
      eq: (col: string, val: unknown) => {
        registro[`eq:${col}`] = val;
        return b;
      },
      gte: (col: string, val: unknown) => {
        registro[`gte:${col}`] = val;
        return b;
      },
      order: () => b,
      limit: (n: number) => {
        registro.limit = n;
        mocks.chamadas.push(registro);
        return Promise.resolve(mocks.resposta);
      },
    };
    return b;
  };
  return {
    supabase: {
      from: (tabela: string) => {
        mocks.chamadas.push({ from: tabela });
        return builder();
      },
    },
  };
});

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <VigiaSaudePanel />
    </QueryClientProvider>
  );
}

describe('VigiaSaudePanel', () => {
  beforeEach(() => {
    mocks.chamadas = [];
    mocks.resposta = { data: [], error: null };
  });

  it('filtra só os alertas do vigia na tabela de alertas', async () => {
    renderizar();
    await waitFor(() => {
      expect(mocks.chamadas.some((c) => c.from === 'alertas')).toBe(true);
    });
    const leitura = mocks.chamadas.find((c) => c['eq:tipo']);
    expect(leitura?.['eq:tipo']).toBe('monitor_health');
    expect(leitura?.limit).toBe(50);
  });

  it('diz que nada foi detectado quando não há alerta na janela', async () => {
    renderizar();
    expect(
      await screen.findByText(/Nenhuma falha de cron ou de webhook detectada nos últimos 30 dias/)
    ).toBeInTheDocument();
  });

  it('mostra título, mensagem e marcação de não lido do alerta', async () => {
    mocks.resposta = {
      data: [
        {
          id: 'a1',
          titulo: '[MONITOR] Cron "enviar-digest" falhou 2× consecutivas',
          mensagem: 'Job: enviar-digest\nErro: Secret "anon_key" ausente no Vault.',
          prioridade: 'alta',
          lido: false,
          created_at: '2026-11-13T16:21:50.906Z',
        },
      ],
      error: null,
    };
    renderizar();
    expect(
      await screen.findByText(/Cron "enviar-digest" falhou 2× consecutivas/)
    ).toBeInTheDocument();
    expect(screen.getByText(/Secret "anon_key" ausente no Vault/)).toBeInTheDocument();
    expect(screen.getByText('não lido')).toBeInTheDocument();
  });

  it('expõe o erro de leitura em vez de fingir tela vazia', async () => {
    mocks.resposta = { data: [], error: { message: 'permission denied for table alertas' } };
    renderizar();
    expect(await screen.findByText(/permission denied for table alertas/)).toBeInTheDocument();
  });
});
