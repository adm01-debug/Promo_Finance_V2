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
vi.mock('@/components/pix-hub/PixDashboard', () => ({ PixDashboard: () => null }));
vi.mock('@/components/asaas/AsaasEstatisticasCards', () => ({ AsaasEstatisticasCards: () => null }));
vi.mock('@/pages/Asaas.parts', () => ({ AsaasHeader: (p: { onNovaCobranca: () => void }) => <button onClick={p.onNovaCobranca}>abrir cobranca</button>, AsaasKpis: () => null, PerformanceChart: () => null, MetasCard: () => null, AuditTrailDialog: () => null, ReprocessDialog: () => null, BoletoPreviewDialog: () => null, QueueHistoryDialog: () => null }));

import Asaas from '@/pages/Asaas';
import PixHub from '@/pages/PixHub';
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
  assinaturas: async () => { fireEvent.click(await screen.findByText('Nova Assinatura')); const c = await screen.findByLabelText('Cliente ASAAS'); return c as HTMLSelectElement; },
};
const assinatura = async (cus: string) => {
  const c = await preencher.assinaturas(); await waitFor(() => expect(c.querySelector(`option[value=${cus}]`)).toBeTruthy());
  fireEvent.change(c, { target: { value: cus } }); fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '99.90' } }); fireEvent.change(screen.getByLabelText('Próximo Vencimento'), { target: { value: '2099-01-10' } });
};
const pix = () => { qc = new QueryClient({ defaultOptions: { queries: { retry: false } } }); return render(<QueryClientProvider client={qc}><MemoryRouter><EmpresaScopeProvider><Espia /><PixHub /></EmpresaScopeProvider></MemoryRouter></QueryClientProvider>); };
const cobranca = async (botao: RegExp, cus: string, cr: string) => { const bt = await screen.findByRole('button', { name: botao }); await waitFor(() => expect(bt).not.toBeDisabled()); fireEvent.click(bt); const c = (await screen.findByLabelText('Cliente ASAAS')) as HTMLSelectElement; await waitFor(() => expect(c.querySelector(`option[value=${cus}]`)).toBeTruthy()); const t = [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value.startsWith('cr-'))); if (t) fireEvent.change(t, { target: { value: cr } }); fireEvent.change(c, { target: { value: cus } }); fireEvent.change(screen.getAllByLabelText(/^Valor/)[0], { target: { value: '150' } }); fireEvent.change(screen.getAllByLabelText(/Vencimento/)[0], { target: { value: '2099-01-10' } }); return t; };
const link = async () => { fireEvent.click(await screen.findByText('Novo Link')); fireEvent.change(await screen.findByLabelText('Nome do link'), { target: { value: 'Venda' } }); fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '50' } }); };

beforeEach(() => { cleanup(); sessionStorage.clear(); localStorage.clear(); h.vinculos = [P, B]; h.edge = vi.fn(async () => { await new Promise((r) => setTimeout(r, h.lento)); return { id: 'x', url: 'http://l', registro_local: true }; }); h.lento = 0; });


for (const [nome, monta, botao] of [['Asaas', () => abrir('cobrancas'), /abrir cobranca/], ['Central PIX', () => pix(), /Receber via PIX/]] as const) {
  it(nome + ': cobranca confirma, duplo clique, titulo e cliente da empresa certa', async () => {
    h.lento = 80; foco('b'); monta(); const t = await cobranca(botao, 'cus_BRASIL', 'cr-b'); console.log(nome, 'achou titulo', !!t, t && [...t.options].map((o) => o.value).join()); const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: /Emitir Cobran/ })); expect(chamadas()).toHaveLength(0); expect(await screen.findByText('Emitir a cobrança por Brasil Marcas?')).toBeInTheDocument();
    await u.dblClick(await screen.findByRole('button', { name: 'Sim, por Brasil Marcas' })); await new Promise((r) => setTimeout(r, 250)); console.log(nome, 'ENVIADO', JSON.stringify(chamadas())); expect(chamadas()).toHaveLength(1); expect(chamadas()[0].data).toMatchObject({ empresa_id: 'b', asaas_customer_id: 'cus_BRASIL' });
  });
  it(nome + ': preenche por uma, troca, emite pela outra: nada da primeira vai junto', async () => {
    foco('b'); monta(); await cobranca(botao, 'cus_BRASIL', 'cr-b'); act(() => scope.focusEmpresa('p')); await new Promise((r) => setTimeout(r, 60)); console.log(nome, 'dialogo aberto apos troca?', !!screen.queryByLabelText('Cliente ASAAS'), 'cliente', (screen.queryByLabelText('Cliente ASAAS') as HTMLSelectElement | null)?.value);
    if (screen.queryByLabelText('Cliente ASAAS')) { const c = screen.getByLabelText('Cliente ASAAS') as HTMLSelectElement; expect(c.value).toBe(''); await waitFor(() => expect(c.querySelector('option[value=cus_PROMO]')).toBeTruthy()); expect(c.querySelector('option[value=cus_BRASIL]')).toBeNull(); expect((screen.getAllByLabelText(/^Valor/)[0] as HTMLInputElement).value).toBe(''); fireEvent.change(c, { target: { value: 'cus_PROMO' } }); fireEvent.change(screen.getAllByLabelText(/^Valor/)[0], { target: { value: '7' } }); fireEvent.change(screen.getAllByLabelText(/Vencimento/)[0], { target: { value: '2099-01-10' } }); } else await cobranca(botao, 'cus_PROMO', 'cr-p');
    fireEvent.click(screen.getByRole('button', { name: /Emitir Cobran/ })); fireEvent.click(await screen.findByRole('button', { name: 'Sim, por Promo' })); await waitFor(() => expect(chamadas()).toHaveLength(1)); expect(JSON.stringify(chamadas()[0])).not.toMatch(/BRASIL|cr-b/); expect(chamadas()[0].data.empresa_id).toBe('p');
  });
  it(nome + ': uma empresa, duplo clique', async () => {
    h.lento = 80; h.vinculos = [P]; monta(); await cobranca(botao, 'cus_PROMO', 'cr-p'); const u = userEvent.setup(); await u.dblClick(screen.getByRole('button', { name: /Emitir Cobran/ })); await new Promise((r) => setTimeout(r, 250)); expect(chamadas()).toHaveLength(1);
  });
}
