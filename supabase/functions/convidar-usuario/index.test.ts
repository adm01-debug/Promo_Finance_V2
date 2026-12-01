import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { checkRateLimit } from '../_shared/rate-limit.ts';
import {
  expectProblem,
  fakeSupabase,
  invoke,
  type OpcoesFakeSupabase,
} from '../_shared/testing/contract-harness.ts';
import { createHandler, type DependenciasConviteUsuario } from './index.ts';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const CONVIDADO_ID = '22222222-2222-4222-8222-222222222222';

const adminAutenticado = {
  userId: ADMIN_ID,
  email: 'admin@empresa.test',
  token: 'token-de-teste',
  clientDoUsuario: {} as never,
};

function cenario(
  opcoes: {
    autenticado?: boolean;
    existente?: boolean;
    limitado?: boolean;
    erroConvite?: boolean;
    erros?: OpcoesFakeSupabase['erros'];
  } = {}
) {
  const eventos = { convites: 0, compensacoes: 0 };
  const banco = fakeSupabase({
    tabelas: {
      profiles: opcoes.existente
        ? [{ id: 'usuario-existente', email: 'novo.usuario@empresa.test' }]
        : [],
      user_roles: [{ user_id: CONVIDADO_ID, role: 'visualizador' }],
    },
    rpc: {
      rate_limit_check: () => [{ permitido: !opcoes.limitado, contagem: opcoes.limitado ? 6 : 1 }],
    },
    erros: opcoes.erros,
    auth: {
      admin: {
        inviteUserByEmail: async () => {
          eventos.convites += 1;
          return opcoes.erroConvite
            ? { data: null, error: { message: 'falha' } }
            : { data: { user: { id: CONVIDADO_ID } }, error: null };
        },
        deleteUser: async () => {
          eventos.compensacoes += 1;
          return { data: null, error: null };
        },
      },
    },
  });
  const deps: DependenciasConviteUsuario = {
    exigirPapel: async () =>
      opcoes.autenticado === false
        ? { ok: false, resposta: new Response(null, { status: 403 }) }
        : { ok: true, dados: adminAutenticado },
    appBaseUrl: () => 'https://app.promofinance.test/caminho-inseguro',
    registrarErro: () => undefined,
    verificarRateLimit: checkRateLimit as DependenciasConviteUsuario['verificarRateLimit'],
    clientDeServico: () => banco.client as never,
  };
  return { handler: createHandler(deps), banco, eventos };
}

const corpoValido = { email: 'Novo.Usuario@Empresa.Test', role: 'financeiro' };
const insercoes = (banco: ReturnType<typeof fakeSupabase>) => banco.de('user_roles', 'insert');

Deno.test('convite de usuário: preflight não exige autenticação', async () => {
  const { handler } = cenario({ autenticado: false });
  assertEquals((await invoke(handler, { method: 'OPTIONS' })).status, 204);
});

Deno.test('convite de usuário: anônimo não alcança Auth nem banco', async () => {
  const { handler, banco, eventos } = cenario({ autenticado: false });
  assertEquals((await invoke(handler, { body: corpoValido })).status, 403);
  assertEquals(eventos.convites, 0);
  assertEquals(banco.chamadas.length, 0);
});

Deno.test(
  'convite de usuário: payload inválido devolve 422 com os campos e não cria convite',
  async () => {
    const { handler, eventos } = cenario();
    const r = await invoke(handler, { body: { email: 'invalido', role: 'root' } });
    expectProblem(r, { status: 422, code: 'VALIDATION_ERROR', fieldPaths: ['email', 'role'] });
    assertEquals(eventos.convites, 0);
  }
);

Deno.test('convite de usuário: rate limit bloqueia antes de consultar ou convidar', async () => {
  const { handler, banco, eventos } = cenario({ limitado: true });
  assertEquals((await invoke(handler, { body: corpoValido })).status, 429);
  assertEquals(eventos.convites, 0);
  assertEquals(banco.de('profiles').length, 0);
});

Deno.test('convite de usuário: e-mail existente não é sobrescrito', async () => {
  const { handler, eventos } = cenario({ existente: true });
  assertEquals((await invoke(handler, { body: corpoValido })).status, 409);
  assertEquals(eventos.convites, 0);
});

Deno.test('convite de usuário: falha de consulta não cria convite', async () => {
  const { handler, eventos } = cenario({ erros: { 'profiles.select': { message: 'falha' } } });
  assertEquals((await invoke(handler, { body: corpoValido })).status, 500);
  assertEquals(eventos.convites, 0);
});

Deno.test('convite de usuário: falha no Auth não escreve papel', async () => {
  const { handler, banco } = cenario({ erroConvite: true });
  assertEquals((await invoke(handler, { body: corpoValido })).status, 502);
  assertEquals(insercoes(banco).length, 0);
});

Deno.test('convite de usuário: persiste apenas o papel solicitado após o convite', async () => {
  const { handler, banco } = cenario();
  const r = await invoke(handler, { body: corpoValido });
  assertEquals(r.status, 201);
  assertEquals(r.corpo, {
    invitation_id: CONVIDADO_ID,
    email: 'novo.usuario@empresa.test',
    role: 'financeiro',
    email_status: 'solicitado_ao_auth',
  });
  assertEquals(
    insercoes(banco).map((c) => c.args),
    [
      {
        user_id: CONVIDADO_ID,
        role: 'financeiro',
        assigned_by: ADMIN_ID,
        is_active: true,
        notes: 'Papel atribuído no convite administrativo.',
      },
    ]
  );
  // O papel padrão criado pelo trigger de Auth saiu; ficou só o solicitado.
  assertEquals(
    banco.tabelas.user_roles.map((l) => l.role),
    ['financeiro']
  );
});

Deno.test('convite de usuário: falha ao atribuir papel compensa a conta recém-criada', async () => {
  const { handler, eventos } = cenario({ erros: { 'user_roles.insert': { message: 'falha' } } });
  assertEquals((await invoke(handler, { body: corpoValido })).status, 500);
  assertEquals(eventos.compensacoes, 1);
});

Deno.test('convite de usuário: falha ao remover papel padrão também compensa a conta', async () => {
  const { handler, banco, eventos } = cenario({
    erros: { 'user_roles.delete': { message: 'falha' } },
  });
  assertEquals((await invoke(handler, { body: corpoValido })).status, 500);
  assertEquals(insercoes(banco).length, 0);
  assertEquals(eventos.compensacoes, 1);
});
