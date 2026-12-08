/**
 * Dá visibilidade à política de retenção (`retencao_politicas`), que governa o
 * expurgo em produção e não tinha tela.
 *
 * Invariantes cobertos:
 *   - quem não é admin GLOBAL não vê o painel nem dispara a RPC (a RPC levanta
 *     42501 para esses, e a policy da tabela só libera SELECT para admin);
 *   - as linhas da RPC chegam na tabela, ordenadas por nome;
 *   - "sem prazo" (dias NULL) é marcado como guarda-para-sempre e entra no
 *     contador — é o caso que importa para LGPD;
 *   - erro da RPC aparece com a mensagem real (supabaseDyn rejeita com
 *     `{ message }`, não com Error).
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  role: 'admin' as string | null,
  rpc: undefined as any,
}));
mocks.rpc = vi.fn();

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ role: mocks.role }) }));
vi.mock('@/lib/supabase-dynamic', () => ({
  supabaseDyn: { rpc: (...a: any[]) => mocks.rpc(...a) },
}));

import { RetencaoDadosPanel } from '@/components/configuracoes/RetencaoDadosPanel';

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <RetencaoDadosPanel />
    </QueryClientProvider>
  );
}

const POLITICAS = [
  {
    tabela: 'webhooks_log',
    coluna: 'created_at',
    dias: 30,
    ativo: true,
    motivo: 'Log operacional',
  },
  { tabela: 'audit_logs', coluna: null, dias: null, ativo: true, motivo: 'Exigência legal' },
  { tabela: 'login_attempts', coluna: 'created_at', dias: 90, ativo: true, motivo: 'Segurança' },
];

beforeEach(() => {
  mocks.role = 'admin';
  mocks.rpc.mockReset().mockResolvedValue({ data: POLITICAS, error: null });
});

describe('RetencaoDadosPanel', () => {
  it('não renderiza nem consulta para quem não é admin global', () => {
    mocks.role = 'financeiro';
    const { container } = montar();
    expect(container).toBeEmptyDOMElement();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('chama a RPC desenhada para isso e lista as políticas ordenadas', async () => {
    montar();
    await waitFor(() =>
      expect(mocks.rpc).toHaveBeenCalledWith('get_retencao_politicas_status', {})
    );

    const linhas = await screen.findAllByText(/^(webhooks_log|audit_logs|login_attempts)$/);
    expect(linhas.map((l) => l.textContent)).toEqual([
      'audit_logs',
      'login_attempts',
      'webhooks_log',
    ]);
    expect(screen.getByText('30 dias')).toBeInTheDocument();
    expect(screen.getByText('90 dias')).toBeInTheDocument();
  });

  it('marca retenção indefinida como guarda-para-sempre e conta no resumo', async () => {
    montar();
    expect(await screen.findByText('sem prazo')).toBeInTheDocument();
    const cartao = screen.getByText(/Sem prazo \(guarda para sempre\)/).closest('div');
    expect(cartao?.textContent).toContain('1');
    expect(screen.getByText('30–90 dias')).toBeInTheDocument();
  });

  it('filtra por "só sem prazo"', async () => {
    montar();
    await screen.findByText('webhooks_log');
    await userEvent.click(screen.getByRole('button', { name: /Só sem prazo/i }));
    expect(screen.getByText('audit_logs')).toBeInTheDocument();
    expect(screen.queryByText('webhooks_log')).not.toBeInTheDocument();
    expect(screen.getByText('1 de 3')).toBeInTheDocument();
  });

  it('mostra o motivo real do erro quando a RPC rejeita sem Error', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: 'Acesso negado' } });
    montar();
    expect(await screen.findByText('Acesso negado')).toBeInTheDocument();
  });

  it('tabela vazia diz que nada é expurgado', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    montar();
    expect(await screen.findByText(/Nenhuma política de retenção cadastrada/i)).toBeInTheDocument();
  });
});
