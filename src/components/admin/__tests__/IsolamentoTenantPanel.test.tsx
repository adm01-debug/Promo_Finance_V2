/**
 * Os gates 25/29/31 apontam furos de isolamento entre empresas, mas só o
 * service_role os executava e nenhuma tela mostrava. Este teste cobre o
 * painel: agrupamento por gate, filtro, estado vazio e erro (não-admin).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { IsolamentoTenantPanel } from '../IsolamentoTenantPanel';

const mocks = vi.hoisted(() => ({
  resposta: { data: [] as unknown[], error: null as { message: string } | null },
  chamadas: [] as string[],
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (fn: string) => {
      mocks.chamadas.push(fn);
      return Promise.resolve(mocks.resposta);
    },
  },
}));

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <IsolamentoTenantPanel />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  mocks.resposta = { data: [], error: null };
  mocks.chamadas = [];
});

describe('IsolamentoTenantPanel', () => {
  it('agrupa os achados por gate e chama a RPC admin', async () => {
    mocks.resposta = {
      data: [
        {
          gate: 'policy_sem_empresa',
          objeto: 'alerts_sent',
          detalhe: 'Admins can delete alerts sent',
          extra: 'DELETE · fk',
        },
        {
          gate: 'rpc_sem_escopo',
          objeto: 'fn_audit_tributario',
          detalhe: 'auditoria_tributaria',
          extra: null,
        },
        {
          gate: 'tabela_sem_indice',
          objeto: 'asaas_customers',
          detalhe: 'sem índice',
          extra: null,
        },
      ],
      error: null,
    };
    renderizar();
    expect(await screen.findByText('alerts_sent')).toBeTruthy();
    expect(screen.getByText('fn_audit_tributario')).toBeTruthy();
    expect(screen.getByText('asaas_customers')).toBeTruthy();
    expect(screen.getByText('Todos (3)')).toBeTruthy();
    expect(mocks.chamadas).toEqual(['get_isolamento_tenant_findings']);
  });

  it('filtra por gate', async () => {
    mocks.resposta = {
      data: [
        { gate: 'policy_sem_empresa', objeto: 'alerts_sent', detalhe: 'p', extra: null },
        { gate: 'tabela_sem_indice', objeto: 'asaas_customers', detalhe: 'm', extra: null },
      ],
      error: null,
    };
    renderizar();
    await screen.findByText('alerts_sent');
    fireEvent.click(screen.getByText('Tabelas (1)'));
    expect(screen.queryByText('alerts_sent')).toBeNull();
    expect(screen.getByText('asaas_customers')).toBeTruthy();
  });

  it('mostra estado vazio quando não há furos', async () => {
    renderizar();
    expect(await screen.findByText(/Nenhum furo de isolamento/)).toBeTruthy();
  });

  it('mostra o erro de acesso negado (não-admin)', async () => {
    mocks.resposta = { data: [], error: { message: 'Acesso restrito a administradores' } };
    renderizar();
    await waitFor(() => expect(screen.getByText(/Acesso restrito a administradores/)).toBeTruthy());
  });
});
