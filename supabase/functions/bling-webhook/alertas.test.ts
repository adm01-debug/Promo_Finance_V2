import { assertEquals, assertRejects } from 'jsr:@std/assert@1';
import { RetryableError } from '../_shared/webhook-idempotency.ts';
import { criarAlertaBling, resolverDestinoAlertaBling, type DadosAlertaBling } from './alertas.ts';

interface Cenario {
  tokens?: Array<{ empresa_id: string }>;
  erroTokens?: string;
  donos?: Record<string, string | null>; // empresa_id -> id do dono (null = sem dono na empresa)
  adminGlobal?: string | null;
  erroInsert?: string;
}

function makeDb(cenario: Cenario) {
  // deno-lint-ignore no-explicit-any
  const inserts: any[] = [];

  const from = (tabela: string) => {
    if (tabela === 'bling_tokens') {
      return {
        select: () =>
          Promise.resolve({
            data: cenario.tokens ?? [],
            error: cenario.erroTokens ? { message: cenario.erroTokens } : null,
          }),
      };
    }

    if (tabela === 'profiles') {
      let empresaId: string | null = null;
      let soAdminGlobal = false;
      const chain = {
        select: () => chain,
        eq: (campo: string, valor: unknown) => {
          if (campo === 'empresa_id') empresaId = String(valor);
          if (campo === 'role' && valor === 'admin') soAdminGlobal = true;
          return chain;
        },
        in: () => chain,
        is: (campo: string) => {
          if (campo === 'empresa_id') soAdminGlobal = true;
          return chain;
        },
        limit: () => chain,
        maybeSingle: () => {
          const id = soAdminGlobal
            ? (cenario.adminGlobal ?? null)
            : (cenario.donos?.[empresaId ?? ''] ?? null);
          return Promise.resolve({ data: id ? { id } : null, error: null });
        },
      };
      return chain;
    }

    if (tabela === 'alertas') {
      return {
        insert: (linha: Record<string, unknown>) => {
          inserts.push(linha);
          return Promise.resolve({
            error: cenario.erroInsert ? { message: cenario.erroInsert } : null,
          });
        },
      };
    }

    throw new Error(`tabela inesperada no teste: ${tabela}`);
  };

  // deno-lint-ignore no-explicit-any
  return { db: { from } as any, inserts };
}

const dados: DadosAlertaBling = {
  tipo: 'bling_pedido',
  titulo: 'Pedido Bling #1 cancelado',
  mensagem: 'O pedido #1 no Bling foi cancelado.',
  prioridade: 'alta',
  entidade_tipo: 'bling_pedido',
  entidade_id: '1',
  acao_url: '/notas-fiscais',
};

Deno.test('destino resolvido: grava alerta com user_id e empresa_id', async () => {
  const { db, inserts } = makeDb({
    tokens: [{ empresa_id: 'empresa-1' }],
    donos: { 'empresa-1': 'financeiro-1' },
  });

  const destinos = await criarAlertaBling(db, dados);

  assertEquals(destinos, [{ empresaId: 'empresa-1', userId: 'financeiro-1' }]);
  assertEquals(inserts.length, 1);
  assertEquals(inserts[0].user_id, 'financeiro-1');
  assertEquals(inserts[0].empresa_id, 'empresa-1');
  assertEquals(inserts[0].titulo, dados.titulo);
});

Deno.test('empresa sem dono cai para o admin global', async () => {
  const { db, inserts } = makeDb({
    tokens: [{ empresa_id: 'empresa-2' }],
    donos: { 'empresa-2': null },
    adminGlobal: 'admin-global',
  });

  await criarAlertaBling(db, dados);

  assertEquals(inserts.length, 1);
  assertEquals(inserts[0].user_id, 'admin-global');
  assertEquals(inserts[0].empresa_id, 'empresa-2');
});

Deno.test('erro do banco no insert vira RetryableError', async () => {
  const { db } = makeDb({
    tokens: [{ empresa_id: 'empresa-1' }],
    donos: { 'empresa-1': 'financeiro-1' },
    erroInsert: 'violates not-null constraint',
  });

  await assertRejects(
    () => criarAlertaBling(db, dados),
    RetryableError,
    'insert alertas: violates not-null constraint'
  );
});

Deno.test('nenhuma empresa conectada vira RetryableError', async () => {
  const { db, inserts } = makeDb({ tokens: [] });

  await assertRejects(() => resolverDestinoAlertaBling(db), RetryableError);
  assertEquals(inserts.length, 0);
});

Deno.test('empresa conectada sem nenhum destinatario vira RetryableError', async () => {
  const { db, inserts } = makeDb({
    tokens: [{ empresa_id: 'empresa-3' }],
    donos: { 'empresa-3': null },
    adminGlobal: null,
  });

  await assertRejects(() => criarAlertaBling(db, dados), RetryableError);
  assertEquals(inserts.length, 0);
});
