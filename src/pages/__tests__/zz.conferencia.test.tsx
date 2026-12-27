import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as React from 'react';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor, fireEvent, act, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ vinculos: [] as unknown[], edge: null as unknown as ReturnType<typeof vi.fn>, lento: 0 }));
vi.mock('@/lib/edge-function-error', async (o) => ({ ...(await o<object>()), invokeEdge: (...a: unknown[]) => h.edge(...a) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' }, isAdmin: true }) }));
const clientes = [
  { id: '1', asaas_id: 'cus_PROMO', nome: 'Cliente da Promo', empresa_id: 'p' },
  { id: '2', asaas_id: 'cus_BRASIL', nome: 'Cliente da Brasil', empresa_id: 'b' },
];
vi.mock('@/integrations/supabase/client', () => {
  const from = (t: string) => {
    const f: Record<string, unknown> = {};
    const res = () => {
      let d: unknown[] = t === 'user_empresas' ? h.vinculos : t === 'asaas_customers' ? clientes.filter((c) => c.empresa_id === f.empresa_id) : [];
      if (t === 'contas_receber') d = [{ id: 'cr-' + f.empresa_id, descricao: 'Titulo ' + f.empresa_id, valor: 10, data_vencimento: '2099-01-01' }];
      return { data: d, error: null, count: d.length };
    };
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'in', 'order', 'limit', 'gte', 'lte', 'not', 'is', 'neq', 'or', 'range', 'gt', 'lt', 'filter']) q[m] = () => q;
    q.eq = (c: string, v: unknown) => ((f[c] = v), q);
    q.maybeSingle = q.single = () => Promise.resolve({ data: null, error: null });
    q.then = (a: (x: unknown) => unknown, b: (x: unknown) => unknown) => Promise.resolve(res()).then(a, b);
    return q;
  };
  const canal = { on: () => canal, subscribe: () => canal, unsubscribe: () => {} };
  return { supabase: { from, rpc: async () => ({ data: null, error: null }), channel: () => canal, removeChannel: () => {}, functions: { invoke: async () => ({ data: { data: [] }, error: null }) }, auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getSession: async () => ({ data: { session: null } }) } } };
});
vi.mock('@/components/ui/select', () => {
  const rot = (n: React.ReactNode): string | undefined => { let r: string | undefined; React.Children.forEach(n, (c) => { if (!r && React.isValidElement(c)) { const p = c.props as { 'aria-label'?: string; children?: React.ReactNode }; r = p['aria-label'] ?? rot(p.children); } }); return r; };
  const ops = (n: React.ReactNode): React.ReactNode[] => { const o: React.ReactNode[] = []; React.Children.forEach(n, (c) => { if (React.isValidElement(c)) { const p = c.props as { value?: string; children?: React.ReactNode }; if (p.value !== undefined && c.type === Item) o.push(<option key={p.value} value={p.value}>{p.children}</option>); else o.push(...ops(p.children)); } }); return o; };
  const Item = () => null; const P = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  return { Select: ({ value, onValueChange, children }: { value?: string; onValueChange?: (v: string) => void; children: React.ReactNode }) => <select aria-label={rot(children)} value={value ?? ''} onChange={(e) => onValueChange?.(e.target.value)}><option value="" />{ops(children)}</select>, SelectItem: Item, SelectTrigger: P, SelectContent: P, SelectValue: () => null, SelectGroup: P, SelectLabel: P, SelectSeparator: P };
});
for (const m of [] as string[]) void m;
vi.mock('@/components/asaas/AsaasEstatisticasCards', () => ({ AsaasEstatisticasCards: () => null }));
vi.mock('@/pages/Asaas.parts', () => ({ AsaasHeader: (p: { onNovaCobranca: () => void }) => <button onClick={p.onNovaCobranca}>abrir cobranca</button>, AsaasKpis: () => null, PerformanceChart: () => null, MetasCard: () => null, AuditTrailDialog: () => null, ReprocessDialog: () => null, BoletoPreviewDialog: () => null, QueueHistoryDialog: () => null }));

import Asaas from '@/pages/Asaas';
import { EmpresaScopeProvider } from '@/contexts/EmpresaScopeContext';
import { useEmpresaScope } from '@/contexts/useEmpresaScope';

const E = (id: string, nome: string, cnpj: string, extra = {}) => ({ id: 'v' + id, empresa_id: id, role: 'admin', is_default: false, provisioned_via: 'manual', ativo: true, empresa: { id, razao_social: nome + ' LTDA', nome_fantasia: nome, cnpj, ativo: true, ...extra } });
const P = E('p', 'Promo', '11.111.111/0001-11'), B = E('b', 'Brasil Marcas', '22.222.222/0001-22');
let scope: ReturnType<typeof useEmpresaScope>; let qc: QueryClient;
const Espia = () => { scope = useEmpresaScope(); return null; };
const abrir = (aba: string) => { qc = new QueryClient({ defaultOptions: { queries: { retry: false } } }); return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={['/asaas?tab=' + aba]}><EmpresaScopeProvider><Espia /><Asaas /></EmpresaScopeProvider></MemoryRouter></QueryClientProvider>); };
const foco = (id: string) => { const s = JSON.stringify({ mode: 'focused', selectedIds: ['p', 'b'], focusedId: id }); sessionStorage.setItem('pf:empresa-scope-v1', s); };
const chamadas = () => h.edge.mock.calls.map((c) => c[1] as { action: string; data: Record<string, unknown> }).filter((x) => x.action.startsWith('criar_'));

const preencher = {
  assinaturas: async () => { fireEvent.click(await screen.findByText('Nova Assinatura')); const c = await screen.findByLabelText('Cliente'); return c as HTMLSelectElement; },
};
const assinatura = async (cus: string) => {
  const c = await preencher.assinaturas(); await waitFor(() => expect(c.querySelector(`option[value=${cus}]`)).toBeTruthy());
  fireEvent.change(c, { target: { value: cus } }); fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '99.90' } }); fireEvent.change(screen.getByLabelText('Próximo Vencimento'), { target: { value: '2099-01-10' } });
};
const link = async () => { fireEvent.click(await screen.findByText('Novo Link')); fireEvent.change(await screen.findByLabelText('Nome do link'), { target: { value: 'Venda' } }); fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '50' } }); };

beforeEach(() => { cleanup(); sessionStorage.clear(); localStorage.clear(); h.vinculos = [P, B]; h.edge = vi.fn(async () => { await new Promise((r) => setTimeout(r, h.lento)); return { id: 'x', url: 'http://l', registro_local: true }; }); h.lento = 0; });

describe('assinatura', () => {
  it('so sai depois de confirmar, com nome e CNPJ; Voltar nao cria e guarda o preenchido', async () => {
    foco('b'); abrir('assinaturas'); await assinatura('cus_BRASIL');
    const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: 'Criar Assinatura' }));
    expect(await screen.findByText('Criar a assinatura por Brasil Marcas?')).toBeInTheDocument();
    expect(document.body.textContent).toContain('CNPJ 22.222.222/0001-22');
    expect(chamadas()).toHaveLength(0);
    await u.click(screen.getByRole('button', { name: 'Voltar' })); await new Promise((r) => setTimeout(r, 50));
    expect(chamadas()).toHaveLength(0); expect((screen.getByLabelText('Cliente') as HTMLSelectElement).value).toBe('cus_BRASIL');
    await u.click(screen.getByRole('button', { name: 'Criar Assinatura' })); await u.click(await screen.findByRole('button', { name: 'Sim, por Brasil Marcas' }));
    await waitFor(() => expect(chamadas()).toHaveLength(1)); console.log('ENVIADO assinatura', JSON.stringify(chamadas()[0]));
  });
  it('clique duplo no Sim cria uma so', async () => {
    h.lento = 80; foco('b'); abrir('assinaturas'); await assinatura('cus_BRASIL'); const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: 'Criar Assinatura' })); const s = await screen.findByRole('button', { name: 'Sim, por Brasil Marcas' });
    await u.dblClick(s); fireEvent.click(s); fireEvent.click(s); await new Promise((r) => setTimeout(r, 200)); console.log('DUPLO assinatura', chamadas().length); expect(chamadas()).toHaveLength(1);
  });
  it('trocar de empresa no meio limpa e a lista de clientes e a da outra', async () => {
    foco('b'); abrir('assinaturas'); await assinatura('cus_BRASIL'); act(() => scope.focusEmpresa('p')); await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('button', { name: 'Criar Assinatura' })).toBeNull();
    const c = await preencher.assinaturas(); await waitFor(() => expect(c.querySelector('option[value=cus_PROMO]')).toBeTruthy()); expect(c.value).toBe(''); expect(c.querySelector('option[value=cus_BRASIL]')).toBeNull();
  });
  it('troca com a confirmacao aberta: nada sai', async () => {
    foco('b'); abrir('assinaturas'); await assinatura('cus_BRASIL'); fireEvent.click(screen.getByRole('button', { name: 'Criar Assinatura' })); await screen.findByRole('button', { name: 'Sim, por Brasil Marcas' });
    act(() => scope.focusEmpresa('p')); await new Promise((r) => setTimeout(r, 50)); expect(screen.queryByRole('button', { name: /Sim, por/ })).toBeNull(); expect(chamadas()).toHaveLength(0);
  });
  it('perde o vinculo com a confirmacao aberta: nada sai pela outra', async () => {
    foco('b'); abrir('assinaturas'); await assinatura('cus_BRASIL'); fireEvent.click(screen.getByRole('button', { name: 'Criar Assinatura' })); await screen.findByRole('button', { name: 'Sim, por Brasil Marcas' });
    h.vinculos = [P]; await act(async () => { await qc.invalidateQueries({ queryKey: ['user-empresas'] }); }); await new Promise((r) => setTimeout(r, 80)); const s = screen.queryByRole('button', { name: /Sim, por/ }); console.log('BOTAO SIM apos perder vinculo:', s?.textContent ?? 'sumiu', '| em uso agora', scope.currentEmpresaId); if (s) fireEvent.click(s); expect(chamadas().filter((c) => c.data.asaas_customer_id !== 'cus_BRASIL')).toHaveLength(0);
  });
  it('uma empresa so: sem confirmacao, e clique duplo', async () => {
    h.lento = 80; h.vinculos = [P]; abrir('assinaturas'); await assinatura('cus_PROMO'); expect(screen.queryByLabelText('Empresa desta tela')).toBeNull(); const u = userEvent.setup();
    await u.dblClick(screen.getByRole('button', { name: 'Criar Assinatura' })); await new Promise((r) => setTimeout(r, 200)); console.log('UMA EMPRESA duplo assinatura', chamadas().length); expect(chamadas()).toHaveLength(1);
  });
});
describe('link', () => {
  it('confirma, empresa certa, duplo clique', async () => {
    h.lento = 80; foco('b'); abrir('links'); await link(); const u = userEvent.setup(); await u.click(screen.getByRole('button', { name: /Gerar Link/ })); expect(chamadas()).toHaveLength(0);
    await u.dblClick(await screen.findByRole('button', { name: 'Sim, por Brasil Marcas' })); await new Promise((r) => setTimeout(r, 200)); expect(chamadas()).toHaveLength(1); expect(chamadas()[0].data.empresa_id).toBe('b');
  });
  it('resposta lenta e troca de empresa: o link criado por uma nao aparece na outra', async () => {
    h.lento = 100; foco('b'); abrir('links'); await link(); fireEvent.click(screen.getByRole('button', { name: /Gerar Link/ })); fireEvent.click(await screen.findByRole('button', { name: 'Sim, por Brasil Marcas' }));
    act(() => scope.focusEmpresa('p')); await new Promise((r) => setTimeout(r, 200)); expect(chamadas()[0].data.empresa_id).toBe('b'); expect(screen.queryByText('http://l')).toBeNull();
  });
});
describe('empresa em uso', () => {
  it('primeiro acesso com duas empresas, sem nunca ter escolhido', async () => {
    abrir('assinaturas'); await waitFor(() => expect(scope.isLoading).toBe(false)); await new Promise((r) => setTimeout(r, 60));
    console.log('PRIMEIRO ACESSO: modo', scope.mode, '| em uso', scope.currentEmpresaId, '| pede escolha?', !!screen.queryByText('Escolha a empresa'), '| seletor mostra', (screen.queryByLabelText('Empresa desta tela') as HTMLSelectElement | null)?.value);
  });
  it('duas abas: a troca na outra aba nao muda esta', async () => {
    foco('b'); abrir('assinaturas'); await assinatura('cus_BRASIL'); const s = JSON.stringify({ mode: 'focused', selectedIds: ['p', 'b'], focusedId: 'p' }); localStorage.setItem('pf:empresa-scope-v1', s); localStorage.setItem('pf:current-empresa-id', 'p');
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'pf:current-empresa-id', newValue: 'p' })); window.dispatchEvent(new StorageEvent('storage', { key: 'pf:empresa-scope-v1', newValue: s })); }); await new Promise((r) => setTimeout(r, 50));
    expect(scope.currentEmpresaId).toBe('b'); expect((screen.getByLabelText('Cliente') as HTMLSelectElement).value).toBe('cus_BRASIL');
  });
  it('sair e voltar no navegador: empresa mantida, formulario limpo', async () => {
    foco('b'); const r = abrir('assinaturas'); await assinatura('cus_BRASIL'); r.unmount(); abrir('assinaturas'); await waitFor(() => expect(scope.currentEmpresaId).toBe('b')); const c = await preencher.assinaturas(); expect(c.value).toBe('');
  });
  it('empresa desativada em uso', async () => {
    h.vinculos = [E('p', 'Promo', '1'), E('b', 'Brasil Marcas', '2', { ativo: false }), E('c', 'Terceira', '3')]; foco('b'); abrir('assinaturas'); await waitFor(() => expect(document.body.textContent).toContain('Escolha acima qual você quer ver')); expect(screen.queryByText('Nova Assinatura')).toBeNull();
  });
  it('empresa desativada em uso e so uma ativa', async () => {
    h.vinculos = [P, E('b', 'Brasil Marcas', '2', { ativo: false })]; foco('b'); abrir('assinaturas'); await waitFor(() => expect(scope.isLoading).toBe(false)); const c = await preencher.assinaturas(); await waitFor(() => expect(c.querySelectorAll('option').length).toBeGreaterThan(1)); console.log('EM USO NA BARRA', scope.currentEmpresaId, '| clientes na tela', [...c.querySelectorAll('option')].map((o) => o.value).join());
  });
});
