Deno.env.set('RATE_LIMIT_DESLIGADO', '1'); // rate limit real ? testado em rate-limit-auth_test.ts
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { fakeEnv, fakeSupabase, invoke } from '../_shared/testing/contract-harness.ts';
import { contaAberta, createHandler, ipValido, resumirContas, type ContaRow } from './index.ts';

const TOKEN = 'token-do-portal-1234567890';
const EMPRESA = 'empresa-1';
const CLIENTE = 'cliente-1';

type ContaFixture = ContaRow & { empresa_id?: string } & Record<string, unknown>;

function conta(over: Partial<ContaFixture> = {}): ContaFixture {
  return {
    id: 'conta-1',
    cliente_id: CLIENTE,
    descricao: 'Fatura 001',
    valor: 100,
    valor_final: null,
    data_vencimento: '2026-01-10',
    status: 'pendente',
    numero_documento: 'NF-1',
    link_boleto: null,
    chave_pix: null,
    parcela_atual: 1,
    numero_parcela_atual: 1,
    total_parcelas: 2,
    ...over,
  };
}

function cenario(tokenOver: Record<string, unknown> = {}) {
  const banco = fakeSupabase({
    tabelas: {
      portal_cliente_tokens: [
        {
          id: 'tok-1',
          cliente_id: CLIENTE,
          email_cliente: 'cliente@teste.com',
          token: TOKEN,
          ativo: true,
          expires_at: '2999-01-01T00:00:00Z',
          ultimo_acesso: null,
          ...tokenOver,
        },
      ],
      clientes: [
        {
          id: CLIENTE,
          nome: 'Cliente Teste',
          razao_social: 'Cliente Teste Ltda',
          cnpj_cpf: '00000000000191',
          email: 'cliente@teste.com',
          empresa_id: EMPRESA,
        },
      ],
      contas_receber: [
        conta({ id: 'c-1', valor: 100, data_vencimento: '2026-01-10', empresa_id: EMPRESA }),
        conta({
          id: 'c-2',
          valor: 50,
          valor_final: 45,
          data_vencimento: '2026-02-10',
          empresa_id: EMPRESA,
        }),
        conta({ id: 'c-3', valor: 999, status: 'recebido', data_vencimento: '2025-12-01' }),
        conta({ id: 'c-4', valor: 30, data_vencimento: '2026-01-05', empresa_id: 'outra-empresa' }),
      ],
      portal_cliente_acessos: [],
    },
  });
  return {
    banco,
    handler: createHandler({ supabase: () => banco.client, env: fakeEnv({}).get }),
  };
}

Deno.test('CP-14: conta encerrada n?o ? pend?ncia do portal', () => {
  for (const status of ['recebido', 'PAGO', 'Cancelado', 'baixado']) {
    assertEquals(contaAberta(status), false, status);
  }
  assertEquals(contaAberta('pendente'), true);
  assertEquals(contaAberta(null), true);
});

Deno.test('CP-14: ip fora de formato n?o vai para coluna inet', () => {
  assertEquals(ipValido('203.0.113.9'), '203.0.113.9');
  assertEquals(ipValido('0.0.0.0'), '0.0.0.0');
  assertEquals(ipValido('::1'), '::1');
  assertEquals(ipValido('desconhecido'), null);
  assertEquals(ipValido(''), null);
  assertEquals(ipValido(null), null);
});

Deno.test('CP-14: resumo ignora pagas, prioriza valor final e separa vencidas', () => {
  const { contas, totais } = resumirContas(
    [
      conta({ id: 'c-1', valor: 100 }),
      conta({
        id: 'c-2',
        valor: 50,
        valor_final: 45,
        data_vencimento: '2026-02-10',
        empresa_id: EMPRESA,
      }),
      conta({ id: 'c-3', valor: 999, status: 'recebido' }),
    ],
    new Date('2026-01-20T12:00:00Z')
  );
  assertEquals(
    contas.map((c) => c.id),
    ['c-1', 'c-2']
  );
  assertEquals(totais, { aberto: 145, vencido: 100, quantidade: 2 });
  assertEquals(contas[0].vencida, true);
  assertEquals(contas[1].vencida, false);
});

Deno.test('CP-14: link inv?lido responde 404 sem tocar dados do cliente', async () => {
  const { handler, banco } = cenario();
  const r = await invoke(handler, { body: { token: 'token-que-nao-existe' } });
  assertEquals(r.status, 404);
  assertEquals(banco.de('clientes').length, 0);
});

Deno.test('CP-14: token desativado e expirado respondem 403', async () => {
  const desativado = cenario({ ativo: false });
  assertEquals((await invoke(desativado.handler, { body: { token: TOKEN } })).status, 403);

  const expirado = cenario({ expires_at: '2020-01-01T00:00:00Z' });
  assertEquals((await invoke(expirado.handler, { body: { token: TOKEN } })).status, 403);
});

Deno.test('CP-14: token v?lido devolve s? as contas abertas da empresa do cliente', async () => {
  const { handler, banco } = cenario();
  const r = await invoke(handler, { body: { token: TOKEN } });

  assertEquals(r.status, 200);
  assertEquals(r.corpo.success, true);
  assertEquals(r.corpo.cliente.nome, 'Cliente Teste');
  assertEquals(
    r.corpo.contas.map((c: { id: string }) => c.id),
    ['c-1', 'c-2']
  );
  assertEquals(r.corpo.totais.quantidade, 2);
  assertEquals(r.corpo.totais.aberto, 145);

  // Empresa de outra empresa e conta paga n?o entram.
  assertEquals(
    r.corpo.contas.some((c: { id: string }) => c.id === 'c-3'),
    false
  );
  assertEquals(
    r.corpo.contas.some((c: { id: string }) => c.id === 'c-4'),
    false
  );
  assertEquals(banco.tabelas.contas_receber.length, 4);
});

Deno.test('CP-14: acesso fica registrado e ?ltimo acesso ? atualizado', async () => {
  const { handler, banco } = cenario();
  await invoke(handler, {
    body: { token: TOKEN },
    headers: { 'user-agent': 'Mozilla/5.0 teste', 'x-forwarded-for': '203.0.113.9' },
  });

  const acessos = banco.tabelas.portal_cliente_acessos;
  assertEquals(acessos.length, 1);
  assertEquals(acessos[0].acao, 'visualizacao');
  assertEquals(acessos[0].token_id, 'tok-1');
  assertEquals(acessos[0].ip_address, '203.0.113.9');
  assertEquals(banco.tabelas.portal_cliente_tokens[0].ultimo_acesso !== null, true);
});

Deno.test('CP-14: m?todo diferente de POST responde 405', async () => {
  const { handler } = cenario();
  const r = await invoke(handler, { method: 'GET' });
  assertEquals(r.status, 405);
});
