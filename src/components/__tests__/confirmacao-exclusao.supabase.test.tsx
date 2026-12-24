/**
 * E-117 - excluir só depois de confirmar, nos componentes que apagam direto
 * pelo cliente Supabase: a lixeira abre o ConfirmDialog e o DELETE só sai no
 * botão de confirmação; "Cancelar" não dispara DELETE.
 */
import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFrom, deletes, dados, auth } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  deletes: [] as string[],
  dados: {} as Record<string, unknown>,
  // Objeto estável: o WebAuthnManager (usePasskeys) recarrega a lista quando `user` muda.
  auth: { user: { id: 'u-1' }, isAdmin: true, currentEmpresaId: 'emp-1' },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
// AdminTelemetria: painéis filhos têm consultas próprias, fora do escopo daqui.
vi.mock('@/components/admin/telemetry/TelemetryCharts', () => ({ TelemetryCharts: () => null }));
vi.mock('@/pages/admin-telemetria/TelemetriaTable', () => ({ TelemetriaTable: () => null }));
for (const [mod, nome] of [
  ['TelemetriaStatsCards', 'TelemetriaStatsCards'],
  ['TelemetriaFilters', 'TelemetriaFilters'],
  ['TelemetriaTopOffenders', 'TelemetriaTopOffenders'],
  ['PerformanceMetrics', 'PerformanceMetrics'],
  ['PerformanceAlertsPanel', 'PerformanceAlertsPanel'],
  ['PerformanceAlertsWeeklyTrend', 'PerformanceAlertsWeeklyTrend'],
  ['IntegrityAlertsPanel', 'IntegrityAlertsPanel'],
  ['RetentionHistoryPanel', 'RetentionHistoryPanel'],
  ['RetentionPoliciesPanel', 'RetentionPoliciesPanel'],
  ['AcessosSuspeitosPanel', 'AcessosSuspeitosPanel'],
  ['CatalogosTributariosHealthPanel', 'CatalogosTributariosHealthPanel'],
  ['CatalogosTributariosHistoryPanel', 'CatalogosTributariosHistoryPanel'],
  ['CoberturaFiscalUFPanel', 'CoberturaFiscalUFPanel'],
  ['RegrasAlertaPanel', 'RegrasAlertaPanel'],
]) {
  vi.doMock(`@/components/admin/telemetry/${mod}`, () => ({ [nome]: () => null }));
}

import { WebAuthnManager } from '@/components/auth/WebAuthnManager';
import { RegrasConciliacaoPanel } from '@/components/conciliacao/RegrasConciliacaoPanel';
import { GeoRestrictionPanel } from '@/components/security/GeoRestrictionPanel';
import { SecuritySettings } from '@/components/configuracoes/SecuritySettings';
import { GerenciadorPermissoes } from '@/components/admin/GerenciadorPermissoes';

/** Cadeia do PostgREST: todo método devolve a cadeia; await resolve com a tabela. */
function cadeia(tabela: string) {
  const c: Record<string, unknown> = {};
  const resultado = () => {
    const d = dados[tabela] ?? [];
    return { data: d, error: null, count: Array.isArray(d) ? d.length : 0 };
  };
  for (const m of ['select', 'eq', 'neq', 'in', 'lt', 'gte', 'lte', 'order', 'limit', 'range']) {
    c[m] = vi.fn(() => c);
  }
  for (const m of ['insert', 'update', 'upsert']) c[m] = vi.fn(() => c);
  c.delete = vi.fn(() => {
    deletes.push(tabela);
    return c;
  });
  c.maybeSingle = () => {
    const d = dados[tabela];
    return Promise.resolve({ data: Array.isArray(d) ? (d[0] ?? null) : (d ?? null), error: null });
  };
  c.single = c.maybeSingle;
  c.then = (ok: (v: unknown) => unknown, erro?: (e: unknown) => unknown) =>
    Promise.resolve(resultado()).then(ok, erro);
  return c;
}

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  deletes.length = 0;
  for (const k of Object.keys(dados)) delete dados[k];
  mockFrom.mockImplementation((t: string) => cadeia(t));
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

/** Clica a lixeira, confere que só abriu o diálogo, cancela, repete e confirma. */
async function confereFluxo(lixeira: string, titulo: string, confirmar: string, tabela: string) {
  fireEvent.click(await screen.findByRole('button', { name: lixeira }));
  expect(screen.getByRole('dialog')).toHaveTextContent(titulo);
  expect(deletes).toEqual([]);

  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(deletes).toEqual([]);

  fireEvent.click(screen.getByRole('button', { name: lixeira }));
  fireEvent.click(screen.getByRole('button', { name: confirmar }));
  await waitFor(() => expect(deletes).toEqual([tabela]));
}

describe('confirmação antes de excluir via Supabase (E-117)', () => {
  it('WebAuthnManager: remover passkey', async () => {
    dados.user_passkeys = [
      {
        id: 'cred-1',
        credential_id: 'x',
        friendly_name: 'iPhone 15',
        device_type: 'multiDevice',
        backed_up: true,
        transports: ['internal'],
        counter: 0,
        created_at: '2026-01-01',
        last_used_at: null,
      },
    ];
    render(<WebAuthnManager />, { wrapper });
    await confereFluxo(
      'Remover passkey iPhone 15',
      'Remover a passkey "iPhone 15"?',
      'Remover',
      'user_passkeys'
    );
  });

  it('RegrasConciliacaoPanel: excluir regra', async () => {
    dados.regras_conciliacao = [
      {
        id: 'r-1',
        padrao_descricao: 'TARIFA',
        entidade_nome: 'Banco',
        lancamento_tipo: 'pagar',
        vezes_aplicada: 3,
        ativo: true,
      },
    ];
    render(<RegrasConciliacaoPanel />, { wrapper });
    await confereFluxo(
      'Excluir regra TARIFA',
      'Excluir a regra "TARIFA"?',
      'Excluir',
      'regras_conciliacao'
    );
  });

  it('GeoRestrictionPanel: remover país da whitelist', async () => {
    dados.security_settings = { id: 's-1', enable_geo_restriction: true };
    dados.allowed_countries = [
      { id: 'c-1', country_code: 'BR', country_name: 'Brasil', ativo: true },
      { id: 'c-2', country_code: 'PT', country_name: 'Portugal', ativo: true },
    ];
    render(<GeoRestrictionPanel />, { wrapper });
    await confereFluxo(
      'Remover Portugal da whitelist',
      'Remover Portugal da whitelist?',
      'Remover',
      'allowed_countries'
    );
  });

  it('SecuritySettings: remover IP permitido', async () => {
    dados.security_settings = { require_2fa: false, restrict_by_ip: true };
    dados.allowed_ips = [
      { id: 'ip-1', ip_address: '10.0.0.1', descricao: null, ativo: true, created_at: '' },
    ];
    render(<SecuritySettings />, { wrapper });
    const lixeira = await screen.findByText('10.0.0.1');
    const botao = lixeira.closest('div[class*="justify-between"]')!.querySelector('button')!;
    fireEvent.click(botao);
    expect(screen.getByRole('dialog')).toHaveTextContent('Remover o IP 10.0.0.1?');
    expect(deletes).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(deletes).toEqual(['allowed_ips']));
  });

  it('GerenciadorPermissoes: salvar com permissão revogada pede confirmação', async () => {
    const user = userEvent.setup();
    // Ids uuid reais (com hífens), como em permissions.id / role_permissions.id.
    const permId = '11111111-2222-4333-8444-555555555555';
    const rpId = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    dados.permissions = [
      { id: permId, name: 'financeiro.aprovar', description: null, module: 'financeiro' },
    ];
    dados.role_permissions = [{ id: rpId, role: 'financeiro', permission_id: permId }];
    render(<GerenciadorPermissoes />, { wrapper });

    await user.click(await screen.findByRole('tab', { name: /Financeiro/ }));
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /Salvar/ }));

    expect(screen.getByRole('dialog')).toHaveTextContent('Revogar 1 permissão?');
    expect(deletes).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Salvar e revogar' }));
    await waitFor(() => expect(deletes).toEqual(['role_permissions']));
    // O DELETE recebe o id da role_permission, não um pedaço do uuid.
    const cadeiaDelete = mockFrom.mock.results
      .map((r) => r.value as Record<string, ReturnType<typeof vi.fn>>)
      .find((c) => c.delete.mock.calls.length > 0)!;
    expect(cadeiaDelete.in).toHaveBeenCalledWith('id', [rpId]);
  });

  // FIN-15: a exclusão manual de telemetria antiga deixou de existir — o
  // expurgo é só pela retenção automática. Guarda contra o botão voltar.
  it('AdminTelemetria: não oferece mais apagar telemetria antiga', async () => {
    const { default: AdminTelemetriaPage } = await import('@/pages/AdminTelemetria');
    render(<AdminTelemetriaPage />, { wrapper });
<<<<<<< HEAD
    expect(
      await screen.findByRole('heading', { name: 'Telemetria de Queries' })
    ).toBeInTheDocument();
=======
    expect(await screen.findByRole('heading', { name: 'Telemetria de Queries' })).toBeInTheDocument();
>>>>>>> c3a87b402a (fix(fin15/fin16): tira apagamento de log e exclusão em massa do acesso comum)
    expect(screen.queryByRole('button', { name: /Limpar \+7d/ })).not.toBeInTheDocument();
    expect(deletes).toEqual([]);
  });
});
