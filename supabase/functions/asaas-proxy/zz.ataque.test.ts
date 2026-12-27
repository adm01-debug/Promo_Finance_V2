Deno.env.set('RATE_LIMIT_DESLIGADO', '1');
import { handler } from './index.ts';
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', C = '00000000-0000-4000-8000-00000000000c';
const CLI: Record<string, string> = { cus_A: A, cus_B: B }, PAG: Record<string, string> = { pay_A: A, pay_B: B }, TRA: Record<string, string> = { tra_A: A, tra_B: B }, LNK: Record<string, string> = { lnk_A: A, lnk_B: B };
const J = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { 'Content-Type': 'application/json' } });
async function chamar(action: string, data: Record<string, unknown>, seg: Record<string, string>, vinculos = [A, B], inativas: string[] = []) {
  const usadas: string[] = []; const g = Deno.env.get, f = globalThis.fetch;
  Deno.env.get = (k: string) => (k.startsWith('ASAAS_') ? seg[k] : ({ SUPABASE_URL: 'https://t.supabase.co', SUPABASE_ANON_KEY: 'a', SUPABASE_SERVICE_ROLE_KEY: 's' } as Record<string, string>)[k] ?? g.call(Deno.env, k));
  globalThis.fetch = (e, i) => {
    const u = e instanceof Request ? e.url : String(e);
    if (u.startsWith('https://api.asaas.com/')) { usadas.push(new Headers(i?.headers).get('access_token') + ' ' + (i?.method ?? 'GET') + ' ' + new URL(u).pathname.replace('/v3', '')); return Promise.resolve(J({ id: 'x', balance: 1, data: [], customer: 'cus_A', status: 'PENDING' })); }
    const q = new URL(u).searchParams, id = (k: string) => (q.get(k) ?? '').replace('eq.', '');
    const um = (m: Record<string, string>, k: string, extra = {}) => J(m[id(k)] ? [{ id: 'l', [k]: id(k), empresa_id: m[id(k)], ...extra }] : []);
    if (u.includes('/auth/v1/user')) return Promise.resolve(J({ id: 'p' }));
    if (u.includes('/user_roles')) return Promise.resolve(J([{ role: 'financeiro' }]));
    if (u.includes('/user_empresas')) return Promise.resolve(J(vinculos.map((x) => ({ empresa_id: x }))));
    if (u.includes('/rest/v1/empresas')) return Promise.resolve(J([{ ativo: !inativas.includes(id('id')) }]));
    if (u.includes('/asaas_customers')) return Promise.resolve(um(CLI, 'asaas_id'));
    if (u.includes('/asaas_payments')) return Promise.resolve(um(PAG, 'asaas_id'));
    if (u.includes('/asaas_transfers')) return Promise.resolve(um(TRA, 'asaas_id'));
    if (u.includes('/asaas_payment_links')) return Promise.resolve(um(LNK, 'asaas_link_id'));
    if (u.includes('/asaas_sync_queue') && (i?.method ?? 'GET') === 'GET') return Promise.resolve(J([{ id: 'q1', attempts: 0, asaas_payments: { id: '1', asaas_id: 'pay_A', empresa_id: A } }, { id: 'q2', attempts: 0, asaas_payments: { id: '2', asaas_id: 'pay_B', empresa_id: B } }, { id: 'q3', attempts: 0, asaas_payments: { id: '3', asaas_id: 'pay_X', empresa_id: null } }]));
    if (u.includes('/rpc/reservar_pix')) return Promise.resolve(J({ liberado: true, nova: true, reserva: { id: 'r', valor: 1, chave_pix: 'k', tipo_chave: 'EVP', metadata: {} } }));
    if (u.includes('/rpc/')) return Promise.resolve(J([{ allowed: true }]));
    return Promise.resolve(J([]));
  };
  try { const r = await handler(new Request('http://l', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer t' }, body: JSON.stringify({ action, data }) })); const c = await r.json(); return `${r.status} ${c.motivo ?? c.code ?? 'ok'} | Asaas: ${usadas.join(', ') || 'nada'}`; }
  finally { Deno.env.get = g; globalThis.fetch = f; }
}
const K = (x: string) => 'ASAAS_API_KEY_' + x.toUpperCase().replaceAll('-', '_');
const duas = { [K(A)]: 'chaveA', [K(B)]: 'chaveB' }, soA = { ASAAS_API_KEY: 'chaveA', ASAAS_EMPRESA_ID: A };
const vet = { asaas_id: 'pay_A', payment_id: 'p', motivo: 'xxxxx', valor: 1, vencimento: '2099-01-01' };
Deno.test({ name: 'ataques', sanitizeOps: false, sanitizeResources: false, fn: async () => {
  const L = async (n: string, p: Promise<string>) => console.log('>>', n.padEnd(62), await p);
  await L('cobranca B com cliente de A', chamar('criar_cobranca', { empresa_id: B, asaas_customer_id: 'cus_A', valor: 1, data_vencimento: '2099-01-01' }, duas));
  await L('assinatura dizendo B com cliente de A', chamar('criar_assinatura', { empresa_id: B, asaas_customer_id: 'cus_A', valor: 1, ciclo: 'mensal' }, duas));
  await L('assinatura sem dizer a empresa (tela antiga)', chamar('criar_assinatura', { asaas_customer_id: 'cus_B', valor: 1, ciclo: 'mensal' }, duas));
  for (const a of ['cancelar_cobranca', 'estornar_cobranca', 'segunda_via_boleto', 'pix_qrcode', 'consultar_cobranca', 'boleto_linha_digitavel', 'obter_comprovante']) await L(a + ': cobranca de B, dizendo A', chamar(a, { ...vet, asaas_id: 'pay_B', empresa_id: A }, duas));
  await L('pix pela B, so A tem conta', chamar('transferir_pix', { empresa_id: B, conta_pagar_id: 'c', valor: 1, idempotency_key: 'k' }, soA));
  await L('pix pela B, as duas tem', chamar('transferir_pix', { empresa_id: B, conta_pagar_id: 'c', valor: 1, idempotency_key: 'k' }, duas));
  await L('sincronizar transferencia de B', chamar('sincronizar_transferencia', { asaas_id: 'tra_B', empresa_id: A }, duas));
  await L('excluir link de B dizendo A', chamar('excluir_link_pagamento', { id: 'lnk_B', empresa_id: A }, duas));
  await L('fila com itens de A, B e sem empresa; so A tem conta', chamar('processar_fila_sincronizacao', {}, soA));
  await L('fila; as duas tem', chamar('processar_fila_sincronizacao', {}, duas));
  await L('empresa C sem vinculo', chamar('criar_link_pagamento', { empresa_id: C, nome: 'x', valor: 1 }, { ...duas, [K(C)]: 'chaveC' }));
  await L('sem nenhuma configuracao', chamar('criar_link_pagamento', { empresa_id: A, nome: 'x', valor: 1 }, {}));
  await L('dono declarado com maiusculas e espaco', chamar('consultar_saldo', { empresa_id: A }, { ASAAS_API_KEY: 'chaveA', ASAAS_EMPRESA_ID: ' ' + A.toUpperCase() + ' ' }));
  await L('chave propria vazia nao cai na geral de outra', chamar('consultar_saldo', { empresa_id: B }, { ...soA, [K(B)]: '  ' }));
  await L('id da empresa em maiusculas no pedido', chamar('consultar_saldo', { empresa_id: B.toUpperCase() }, soA));
  await L('cancelar assinatura dizendo B, cliente da resposta e de A', chamar('cancelar_assinatura', { empresa_id: B, asaas_id: 'sub' }, duas));
  for (const [a, d] of [['criar_link_pagamento', { nome: 'x', valor: 1 }], ['transferir_pix', { conta_pagar_id: 'c', valor: 1, idempotency_key: 'k' }], ['cancelar_assinatura', { asaas_id: 'sub' }], ['cancelar_cobranca', { asaas_id: 'pay_B' }], ['estornar_cobranca', { asaas_id: 'pay_B' }], ['consultar_cobranca', { asaas_id: 'pay_B' }]] as [string, Record<string, unknown>][]) await L('B DESLIGADA: ' + a, chamar(a, { empresa_id: B, ...d }, duas, [A, B], [B]));
  await L('saldo sem dizer, pessoa de uma empresa so (B)', chamar('consultar_saldo', {}, soA, [B]));
} });
