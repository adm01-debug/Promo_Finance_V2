/**
 * Cada empresa opera na própria conta Asaas. Duas empresas, A com conta e B sem, e uma pessoa
 * que acessa as duas: nada de B pode sair pela conta de A.
 */
Deno.env.set('RATE_LIMIT_DESLIGADO', '1');
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { handler } from './index.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const CLIENTES: Record<string, string> = { cus_A: A, cus_B: B };

/** Chama a função real com banco e Asaas simulados; devolve as chaves que chegaram ao Asaas. */
async function chamar(
  action: string,
  data: Record<string, unknown>,
  segredos: Record<string, string> = { ASAAS_API_KEY: 'chave-de-a', ASAAS_EMPRESA_ID: A },
  desligadas: string[] = []
) {
  const asaas: { caminho: string; chave: string | null }[] = [];
  const enviados: Record<string, unknown>[] = [];
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  const envOriginal = Deno.env.get;
  const fetchOriginal = globalThis.fetch;
  Deno.env.get = (k: string) =>
    k.startsWith('ASAAS_')
      ? segredos[k]
      : ({
          SUPABASE_URL: 'https://test.supabase.co',
          SUPABASE_ANON_KEY: 'anon',
          SUPABASE_SERVICE_ROLE_KEY: 'servico',
        }[k] ?? envOriginal.call(Deno.env, k));
  globalThis.fetch = (entrada, init) => {
    const url = entrada instanceof Request ? entrada.url : String(entrada);
    if (url.startsWith('https://api.asaas.com/')) {
      const chave = new Headers(init?.headers).get('access_token');
      asaas.push({ caminho: new URL(url).pathname, chave });
      if (init?.body) enviados.push(JSON.parse(String(init.body)));
      return Promise.resolve(json({ id: 'x_1', balance: 10, data: [], customer: 'cus_A' }));
    }
    const filtro = new URL(url).searchParams;
    if (url.includes('/auth/v1/user')) return Promise.resolve(json({ id: 'pessoa' }));
    if (url.includes('/user_roles')) return Promise.resolve(json([{ role: 'financeiro' }]));
    if (url.includes('/rest/v1/empresas'))
      return Promise.resolve(
        json([{ ativo: !desligadas.includes((filtro.get('id') ?? '').replace('eq.', '')) }])
      );
    if (url.includes('/user_empresas'))
      return Promise.resolve(json([{ empresa_id: A }, { empresa_id: B }]));
    if (url.includes('/asaas_customers')) {
      const id = (filtro.get('asaas_id') ?? '').replace('eq.', '');
      return Promise.resolve(
        json(CLIENTES[id] ? [{ id: 'local', asaas_id: id, empresa_id: CLIENTES[id] }] : [])
      );
    }
    if (url.includes('/rpc/')) return Promise.resolve(json([{ allowed: true, liberado: true }]));
    return Promise.resolve(json([]));
  };
  try {
    const res = await handler(
      new Request('http://localhost/asaas-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer t' },
        body: JSON.stringify({ action, data }),
      })
    );
    return { status: res.status, corpo: await res.json(), asaas, enviados };
  } finally {
    Deno.env.get = envOriginal;
    globalThis.fetch = fetchOriginal;
  }
}

const opcoes = { sanitizeOps: false, sanitizeResources: false };
const DE_B: [string, Record<string, unknown>][] = [
  ['criar_cliente', { nome: 'X', cpf_cnpj: '1' }],
  [
    'criar_cobranca',
    { asaas_customer_id: 'cus_B', tipo: 'pix', valor: 10, data_vencimento: '2099-01-01' },
  ],
  ['criar_assinatura', { asaas_customer_id: 'cus_B', valor: 10, ciclo: 'mensal' }],
  ['criar_link_pagamento', { nome: 'X', valor: 10 }],
  ['transferir_pix', { conta_pagar_id: 'c', valor: 10, idempotency_key: 'k' }],
  ['consultar_saldo', {}],
  ['cancelar_assinatura', { asaas_id: 'sub_1' }],
  ['listar_clientes', {}],
  ['listar_assinaturas', {}],
  ['listar_links_pagamento', {}],
  ['listar_antecipacoes', {}],
  ['extrato', {}],
];

for (const [action, data] of DE_B) {
  Deno.test({
    name: `conta por empresa: ${action} de empresa sem conta é recusado e nada chega ao Asaas`,
    ...opcoes,
    async fn() {
      const r = await chamar(action, { ...data, empresa_id: B });
      assertEquals([r.status, r.corpo.motivo, r.asaas], [409, 'empresa_sem_conta_asaas', []]);
      assert(String(r.corpo.message).includes('não tem conta Asaas configurada'));
    },
  });
}

Deno.test({
  name: 'conta por empresa: com conta própria, a cobrança sai com a chave dela',
  ...opcoes,
  async fn() {
    const segredos = {
      ASAAS_API_KEY: 'chave-de-a',
      ASAAS_EMPRESA_ID: A,
      ASAAS_API_KEY_00000000_0000_4000_8000_00000000000B: 'chave-de-b',
    };
    const deB = await chamar(
      'criar_link_pagamento',
      { nome: 'X', valor: 10, empresa_id: B },
      segredos
    );
    assertEquals(
      deB.asaas.map((c) => c.chave),
      ['chave-de-b']
    );
    const deA = await chamar('consultar_saldo', { empresa_id: A }, segredos);
    assertEquals([deA.status, deA.asaas.map((c) => c.chave)], [200, ['chave-de-a']]);
  },
});

Deno.test({
  name: 'conta por empresa: chave geral sem dono declarado não serve a ninguém',
  ...opcoes,
  async fn() {
    const r = await chamar('consultar_saldo', { empresa_id: A }, { ASAAS_API_KEY: 'geral' });
    assertEquals([r.status, r.asaas], [409, []]);
  },
});

Deno.test({
  name: 'conta por empresa: cliente de uma e cobrança por outra é recusada',
  ...opcoes,
  async fn() {
    const segredos = {
      ASAAS_API_KEY_00000000_0000_4000_8000_00000000000A: 'chave-de-a',
      ASAAS_API_KEY_00000000_0000_4000_8000_00000000000B: 'chave-de-b',
    };
    for (const [action, extra] of [
      ['criar_cobranca', { tipo: 'pix', data_vencimento: '2099-01-01' }],
      ['criar_assinatura', { ciclo: 'mensal' }],
    ] as const) {
      const r = await chamar(
        action,
        { asaas_customer_id: 'cus_A', valor: 10, empresa_id: B, ...extra },
        segredos
      );
      assertEquals([action, r.status, r.asaas], [action, 422, []]);
    }
  },
});

Deno.test({
  name: 'conta por empresa: quem acessa duas precisa dizer de qual é o saldo',
  ...opcoes,
  async fn() {
    const r = await chamar('consultar_saldo', {});
    assertEquals([r.status, r.asaas], [400, []]);
  },
});

Deno.test({
  name: 'empresa desligada no cadastro não cobra, não paga e não consulta, mesmo com chave',
  ...opcoes,
  fn: async () => {
    const segredos = { ASAAS_API_KEY: 'chave-de-a', ASAAS_EMPRESA_ID: A };
    for (const [acao, dados] of [
      ['criar_cliente', { nome: 'X', cpf_cnpj: '1', empresa_id: A }],
      ['consultar_saldo', { empresa_id: A }],
    ] as [string, Record<string, unknown>][]) {
      const r = await chamar(acao, dados, segredos, [A]);
      assertEquals([r.status, r.corpo.motivo, r.asaas], [409, 'empresa_inativa', []]);
    }
    const ligada = await chamar('consultar_saldo', { empresa_id: A }, segredos);
    assertEquals([ligada.status, ligada.asaas.length > 0], [200, true]);
  },
});

// O Asaas liga sozinho e-mail, SMS e ligação de robô para todo cliente novo.
const SEM_AVISO: [string, Record<string, unknown>, Record<string, unknown>][] = [
  ['criar_cliente', { nome: 'X', cpf_cnpj: '1' }, { notificationDisabled: true }],
  [
    'editar_cliente',
    { asaas_id: 'cus_A', email: 'x@teste.invalid' },
    { notificationDisabled: true },
  ],
  [
    'criar_link_pagamento',
    { nome: 'X', valor: 10, notificacoes: true },
    { notificationEnabled: false },
  ],
];

// Cobrança avulsa e assinatura não confiam só no cadastro: o cliente pode ter nascido fora daqui.
// Toda cobrança nova desliga os avisos do Asaas no cliente existente ANTES de criar a cobrança.
for (const [action, data] of [
  [
    'criar_cobranca',
    {
      asaas_customer_id: 'cus_A',
      tipo: 'pix',
      valor: 10,
      data_vencimento: '2099-01-01',
      desativar_notificacoes: true,
    },
  ],
  ['criar_assinatura', { asaas_customer_id: 'cus_A', valor: 10, ciclo: 'mensal' }],
] as [string, Record<string, unknown>][]) {
  Deno.test({
    name: `avisos do Asaas: ${action} desliga o aviso no cliente existente antes de cobrar`,
    ...opcoes,
    async fn() {
      const r = await chamar(action, { ...data, empresa_id: A });
      assertEquals(r.status, 200);
      const caminhos = r.asaas.map((a) => a.caminho);
      const posSilenciar = caminhos.indexOf('/v3/customers/cus_A');
      assert(posSilenciar >= 0, `não desligou os avisos: ${caminhos.join(', ')}`);
      assert(
        posSilenciar < caminhos.findIndex((c) => c === '/v3/payments' || c === '/v3/subscriptions'),
        'a cobrança nasceu antes de desligar os avisos'
      );
      assertEquals(r.enviados[posSilenciar], { notificationDisabled: true });
      const posCobranca = caminhos.indexOf('/v3/payments');
      if (posCobranca >= 0) assertEquals(r.enviados[posCobranca].postalService, false);
    },
  });
}

for (const [action, data, esperado] of SEM_AVISO) {
  Deno.test({
    name: `avisos do Asaas: ${action} deixa o cliente sem aviso automático`,
    ...opcoes,
    async fn() {
      const r = await chamar(action, { ...data, empresa_id: A });
      assertEquals(r.enviados.length, 1);
      const [campo, valor] = Object.entries(esperado)[0];
      assertEquals(r.enviados[0][campo], valor);
    },
  });
}
