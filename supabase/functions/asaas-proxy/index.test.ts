import { assertEquals } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import { handler } from './index.ts';

/**
 * Unit Tests for Asaas Proxy
 * Testing authorization and basic validation logic
 */

const originalEnvGet = Deno.env.get;

function setupMockEnv() {
  Deno.env.get = (key: string) => {
    if (key === 'ASAAS_API_KEY') return 'test-key';
    if (key === 'ASAAS_EMPRESA_ID') return 'emp-1';
    if (key === 'SUPABASE_URL') return 'https://test.supabase.co';
    if (key === 'SUPABASE_ANON_KEY') return 'test-anon-key';
    if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'test-service-key';
    return originalEnvGet(key);
  };
}

function restoreEnv() {
  Deno.env.get = originalEnvGet;
}

Deno.test({
  name: 'Asaas Proxy: returns 401 if Authorization header is missing',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();
    try {
      const req = new Request('http://localhost/asaas-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'listar_clientes', data: {} }),
      });

      const response = await handler(req);
      assertEquals(response.status, 401);
      const body = await response.json();
      assertEquals(body.code, 'UNAUTHORIZED');
      assertEquals(body.message, 'Não autorizado');
    } finally {
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Asaas Proxy: returns 422 for invalid action (Ação desconhecida)',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const urlStr = url.toString();
      if (urlStr.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ user: { id: 'test-user' } }), { status: 200 });
      }
      if (urlStr.includes('/rest/v1/user_roles')) {
        return new Response(JSON.stringify([{ role: 'admin' }]), { status: 200 });
      }
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    };

    try {
      const req = new Request('http://localhost/asaas-proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer some-token',
        },
        body: JSON.stringify({ action: 'unknown_action_test', data: {} }),
      });

      const response = await handler(req);
      const body = await response.json();
      assertEquals(response.status, 422);
      assertEquals(body.code, 'VALIDATION_ERROR');
      assertEquals(body.message, 'Ação desconhecida: unknown_action_test');
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

Deno.test({
  name: 'Asaas Proxy: successfully calls consultar_saldo',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    setupMockEnv();

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const urlStr = url.toString();
      if (urlStr.includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ user: { id: 'test-user' } }), { status: 200 });
      }
      if (urlStr.includes('/rest/v1/user_roles')) {
        return new Response(JSON.stringify([{ role: 'admin' }]), { status: 200 });
      }
      if (urlStr.includes('/rest/v1/empresas')) {
        return new Response(JSON.stringify([{ ativo: true }]), { status: 200 });
      }
      if (urlStr.includes('/rest/v1/user_empresas')) {
        return new Response(JSON.stringify([{ empresa_id: 'emp-1' }]), { status: 200 });
      }
      if (urlStr.includes('/finance/balance')) {
        return new Response(JSON.stringify({ balance: 1500.5 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    };

    try {
      const req = new Request('http://localhost/asaas-proxy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer some-token',
        },
        body: JSON.stringify({ action: 'consultar_saldo', data: {} }),
      });

      const response = await handler(req);
      assertEquals(response.status, 200);
      const body = await response.json();
      assertEquals(body.balance, 1500.5);
    } finally {
      globalThis.fetch = originalFetch;
      restoreEnv();
    }
  },
});

/**
 * PIX a fornecedor: `reservar_pix_fornecedor` decide (chave cadastrada e
 * validada, titular = CNPJ, 24 h, alçada por papel, duplicidade no dia) e
 * reserva a transferência ANTES da chamada ao Asaas. As regras em si são
 * testadas em supabase/tests/sql/trava_pix_fornecedor.test.sql; aqui se testa
 * que a edge obedece a decisão e paga só a chave da reserva.
 */
type RespostaMock = { status: number; body: unknown };

const RESERVA_NOVA = {
  id: 'linha-nova',
  metadata: {},
  status: 'PENDING',
  valor: 10,
  chave_pix: 'pix@fornecedor.com',
  tipo_chave: 'EMAIL',
  conta_pagar_id: 'conta-1',
  fornecedor_id: 'forn-1',
};

function montarFetchPix(opcoes: {
  decisao: Record<string, unknown>;
  respostaAsaas?: RespostaMock;
}) {
  const chamadas = {
    asaasTransfers: 0,
    patch: 0,
    rpc: 0,
    rpcBody: null as Record<string, unknown> | null,
    asaasBody: null as Record<string, unknown> | null,
  };

  const fetchMock = async (url: string | URL | Request, init?: RequestInit) => {
    const urlStr = url.toString();
    const metodo = (init?.method || 'GET').toUpperCase();

    if (urlStr.includes('/auth/v1/user')) {
      return new Response(JSON.stringify({ user: { id: 'test-user' } }), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/empresas')) {
      return new Response(JSON.stringify([{ ativo: true }]), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/user_empresas')) {
      return new Response(JSON.stringify([{ empresa_id: 'emp-1' }]), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/user_roles')) {
      return new Response(JSON.stringify([{ role: 'admin' }]), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/rpc/reservar_pix_fornecedor')) {
      chamadas.rpc++;
      chamadas.rpcBody = JSON.parse(String(init?.body ?? '{}'));
      return new Response(JSON.stringify(opcoes.decisao), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (urlStr.includes('/rest/v1/asaas_transfers')) {
      if (metodo === 'PATCH') {
        chamadas.patch++;
        return new Response(JSON.stringify([{ id: 'linha-nova' }]), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/asaas_audit_trail')) {
      return new Response(JSON.stringify([]), { status: 201 });
    }
    // Prefixo completo, não substring: CodeQL (incomplete URL substring
    // sanitization) reprova `includes('api.asaas.com')`, porque um host
    // arbitrário pode vir antes ou depois dele.
    if (urlStr.startsWith('https://api.asaas.com/') && urlStr.includes('/transfers')) {
      chamadas.asaasTransfers++;
      chamadas.asaasBody = JSON.parse(String(init?.body ?? '{}'));
      const resp = opcoes.respostaAsaas ?? {
        status: 200,
        body: { id: 'tra_novo', status: 'PENDING' },
      };
      return new Response(JSON.stringify(resp.body), {
        status: resp.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
  };

  return { fetchMock, chamadas };
}

function requisicaoPix(extra: Record<string, unknown> = {}) {
  return new Request('http://localhost/asaas-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer some-token' },
    body: JSON.stringify({
      action: 'transferir_pix',
      data: {
        empresa_id: 'emp-1',
        conta_pagar_id: 'conta-1',
        valor: 10,
        chave_pix: 'outra-chave-digitada@exemplo.com',
        tipo_chave: 'EMAIL',
        idempotency_key: 'chave-1',
        ...extra,
      },
    }),
  });
}

async function comFetchPix(
  opcoes: Parameters<typeof montarFetchPix>[0],
  corpo: (chamadas: ReturnType<typeof montarFetchPix>['chamadas']) => Promise<void>
) {
  setupMockEnv();
  const originalFetch = globalThis.fetch;
  const { fetchMock, chamadas } = montarFetchPix(opcoes);
  globalThis.fetch = fetchMock as typeof globalThis.fetch;
  try {
    await corpo(chamadas);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
}

Deno.test({
  name: 'Asaas Proxy: PIX liberado paga a chave CADASTRADA da reserva, uma única vez',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetchPix(
      { decisao: { liberado: true, nova: true, reserva: RESERVA_NOVA } },
      async (c) => {
        const response = await handler(requisicaoPix());
        assertEquals(response.status, 200);
        await response.json();
        assertEquals(c.rpc, 1);
        assertEquals(c.rpcBody?.p_conta_pagar_id, 'conta-1');
        assertEquals(c.rpcBody?.p_chave_informada, 'outra-chave-digitada@exemplo.com');
        assertEquals(c.rpcBody?.p_confirmar_duplicado, false);
        assertEquals(c.asaasTransfers, 1);
        // a chave digitada nunca chega ao provedor
        assertEquals(c.asaasBody?.pixAddressKey, 'pix@fornecedor.com');
        assertEquals(c.asaasBody?.pixAddressKeyType, 'EMAIL');
        assertEquals(c.asaasBody?.value, 10);
        assertEquals(c.patch, 1);
      }
    );
  },
});

Deno.test({
  name: 'Asaas Proxy: PIX com idempotência repetida devolve a reserva e NÃO chama o Asaas',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetchPix(
      {
        decisao: {
          liberado: true,
          nova: false,
          reserva: { id: 'linha-antiga', asaas_id: 'tra_antigo', status: 'PENDING' },
        },
      },
      async (c) => {
        const response = await handler(requisicaoPix());
        assertEquals(response.status, 200);
        const body = await response.json();
        assertEquals(body.id, 'linha-antiga');
        assertEquals(body.asaas_id, 'tra_antigo');
        assertEquals(c.asaasTransfers, 0);
      }
    );
  },
});

Deno.test({
  name: 'Asaas Proxy: PIX recusado pelo Asaas mantém a reserva marcada como falha',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetchPix(
      {
        decisao: { liberado: true, nova: true, reserva: RESERVA_NOVA },
        respostaAsaas: {
          status: 400,
          body: { errors: [{ code: 'invalid_value', description: 'Saldo insuficiente' }] },
        },
      },
      async (c) => {
        const response = await handler(requisicaoPix({ idempotency_key: 'chave-recusada' }));
        assertEquals(response.status, 422);
        await response.json();
        // a reserva é marcada como falha (PATCH), nunca apagada
        assertEquals(c.patch, 1);
      }
    );
  },
});

for (const [codigo, mensagem] of [
  ['chave_nao_cadastrada', 'O fornecedor não tem chave PIX cadastrada.'],
  ['chave_aguardando_validacao', 'A chave PIX do fornecedor aguarda a validação.'],
  ['chave_em_espera', 'Chave nova: o pagamento só é liberado 24 h depois.'],
  ['titular_diferente', 'O titular da chave PIX não é o CNPJ do fornecedor.'],
  ['chave_diferente_do_cadastro', 'A chave informada não é a cadastrada.'],
  ['sem_aprovacao_na_alcada', 'Pagamento sem aprovação na alçada.'],
]) {
  Deno.test({
    name: `Asaas Proxy: PIX recusado pela trava (${codigo}) não chama o Asaas`,
    sanitizeOps: false,
    sanitizeResources: false,
    async fn() {
      await comFetchPix({ decisao: { liberado: false, codigo, mensagem } }, async (c) => {
        const response = await handler(requisicaoPix());
        assertEquals(response.status, 422);
        const body = await response.json();
        assertEquals(body.code, 'UNPROCESSABLE');
        assertEquals(body.motivo, codigo);
        assertEquals(body.message, mensagem);
        assertEquals(c.asaasTransfers, 0);
        assertEquals(c.patch, 0);
      });
    },
  });
}

Deno.test({
  name: 'Asaas Proxy: PIX duplicado no dia pede confirmação (409) e repassa a confirmação',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetchPix(
      { decisao: { liberado: false, codigo: 'possivel_duplicidade', mensagem: 'Confirme.' } },
      async (c) => {
        const response = await handler(requisicaoPix());
        assertEquals(response.status, 409);
        const body = await response.json();
        assertEquals(body.motivo, 'possivel_duplicidade');
        assertEquals(c.asaasTransfers, 0);
      }
    );
    await comFetchPix(
      { decisao: { liberado: true, nova: true, reserva: RESERVA_NOVA } },
      async (c) => {
        const response = await handler(
          requisicaoPix({ idempotency_key: 'chave-2', confirmar_duplicado: true })
        );
        assertEquals(response.status, 200);
        await response.json();
        assertEquals(c.rpcBody?.p_confirmar_duplicado, true);
        assertEquals(c.asaasTransfers, 1);
      }
    );
  },
});

Deno.test({
  name: 'Asaas Proxy: PIX sem conta a pagar é recusado antes de qualquer reserva',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetchPix(
      { decisao: { liberado: true, nova: true, reserva: RESERVA_NOVA } },
      async (c) => {
        const response = await handler(requisicaoPix({ conta_pagar_id: undefined }));
        assertEquals(response.status, 422);
        await response.json();
        assertEquals(c.rpc, 0);
        assertEquals(c.asaasTransfers, 0);
      }
    );
  },
});
// ---------------------------------------------------------------- isolamento
// SEG-23: as guardas de tenant existem, mas nenhum teste provava que empresa de
// terceiro recebe 403 — só o caminho da própria empresa. Um erro de digitação em
// `includes` vs `some` passaria batido e liberaria dados de outra empresa.

type ChamadaAsaas = { url: string; body: Record<string, unknown> | null };

function montarFetchIsolamento(opcoes: { empresasDoUsuario: string[]; pagamentoEmpresa?: string }) {
  const chamadasAsaas: ChamadaAsaas[] = [];

  const fetchMock = async (url: string | URL | Request, init?: RequestInit) => {
    const urlStr = url.toString();

    if (urlStr.includes('/auth/v1/user')) {
      return new Response(JSON.stringify({ user: { id: 'test-user' } }), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/user_empresas')) {
      return new Response(
        JSON.stringify(opcoes.empresasDoUsuario.map((empresa_id) => ({ empresa_id }))),
        { status: 200 }
      );
    }
    if (urlStr.includes('/rest/v1/user_roles')) {
      return new Response(JSON.stringify([{ role: 'admin' }]), { status: 200 });
    }
    if (urlStr.includes('/rest/v1/asaas_payments')) {
      const empresa_id = opcoes.pagamentoEmpresa;
      return new Response(JSON.stringify(empresa_id ? [{ empresa_id }] : []), { status: 200 });
    }
    if (urlStr.startsWith('https://api.asaas.com/')) {
      chamadasAsaas.push({
        url: urlStr,
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      return new Response(JSON.stringify({ id: 'nao_deveria_existir' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
  };

  return { fetchMock, chamadasAsaas };
}

async function comFetchIsolamento(
  opcoes: Parameters<typeof montarFetchIsolamento>[0],
  corpo: (chamadasAsaas: ChamadaAsaas[]) => Promise<void>
) {
  setupMockEnv();
  const originalFetch = globalThis.fetch;
  const { fetchMock, chamadasAsaas } = montarFetchIsolamento(opcoes);
  globalThis.fetch = fetchMock as typeof globalThis.fetch;
  try {
    await corpo(chamadasAsaas);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
}

function requisicaoAutenticada(action: string, data: Record<string, unknown>) {
  return new Request('http://localhost/asaas-proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer some-token' },
    body: JSON.stringify({ action, data }),
  });
}

Deno.test({
  name: 'Asaas Proxy: criar_cliente para empresa de terceiro responde 403 e não chama a API',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetchIsolamento({ empresasDoUsuario: ['emp-1'] }, async (chamadasAsaas) => {
      const response = await handler(
        requisicaoAutenticada('criar_cliente', {
          empresa_id: 'emp-2',
          nome: 'Cliente da outra empresa',
          cpf_cnpj: '11222333000181',
        })
      );

      assertEquals(response.status, 403);
      const body = await response.json();
      assertEquals(body.error, 'sem_permissao_empresa');
      // O id da empresa alheia não volta no corpo: o cliente não descobre
      // quais tenants existem no sistema.
      assertEquals(JSON.stringify(body).includes('emp-2'), false);
      assertEquals(chamadasAsaas.length, 0);
    });
  },
});

Deno.test({
  name: 'Asaas Proxy: cobrança de empresa de terceiro responde 403 mesmo com empresa_id omitido',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetchIsolamento(
      { empresasDoUsuario: ['emp-1'], pagamentoEmpresa: 'emp-2' },
      async (chamadasAsaas) => {
        const response = await handler(
          requisicaoAutenticada('consultar_cobranca', { asaas_id: 'pay_da_outra_empresa' })
        );

        assertEquals(response.status, 403);
        const body = await response.json();
        assertEquals(body.error, 'sem_permissao_empresa');
        // A cobrança alheia existe, mas a resposta é a mesma de inexistente:
        // não confirmar a existência de recursos de outro tenant.
        assertEquals(chamadasAsaas.length, 0);
      }
    );
  },
});

Deno.test({
  name: 'Asaas Proxy: usuário multiempresa sem empresa_id não recebe dados de nenhuma empresa',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    await comFetchIsolamento({ empresasDoUsuario: ['emp-1', 'emp-2'] }, async (chamadasAsaas) => {
      const response = await handler(requisicaoAutenticada('listar_clientes', {}));

      assertEquals(response.status, 400);
      const body = await response.json();
      assertEquals(body.error, 'empresa_obrigatoria');
      assertEquals(chamadasAsaas.length, 0);
    });
  },
});
