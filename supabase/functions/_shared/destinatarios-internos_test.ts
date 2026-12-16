import { assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { filtrarDestinatariosInternos } from './destinatarios-internos.ts';

// deno-lint-ignore no-explicit-any
type Resposta = { data: unknown; error: { message: string } | null };
// deno-lint-ignore no-explicit-any
type Respostas = Record<string, Resposta>;

function sbFake(respostas: Respostas) {
  let tabela = '';
  function resultado(): Promise<Resposta> {
    return Promise.resolve(respostas[tabela] ?? { data: [], error: null });
  }
  const builder = {
    select: () => builder,
    eq: () => builder,
    in: () => resultado(),
    then: (...args: Parameters<Promise<Resposta>['then']>) => resultado().then(...args),
    catch: (fn: (e: unknown) => unknown) => resultado().catch(fn),
    finally: (fn: () => void) => resultado().finally(fn),
  };
  return {
    from(nome: string) {
      tabela = nome;
      return builder;
    },
  } as never;
}

Deno.test('mantem apenas e-mail de usuario vinculado a empresa', async () => {
  const sb = sbFake({
    user_empresas: { data: [{ user_id: 'u1' }, { user_id: 'u2' }], error: null },
    profiles: { data: [{ email: 'Fiscal@Empresa.com' }], error: null },
  });
  const r = await filtrarDestinatariosInternos(sb, 'emp-1', [
    'fiscal@empresa.com',
    'invasor@gmail.com',
  ]);
  assertEquals(r.permitidos, ['fiscal@empresa.com']);
  assertEquals(r.recusados, ['invasor@gmail.com']);
});

Deno.test('empresa sem vinculo ativo nao entrega para ninguem', async () => {
  const sb = sbFake({
    user_empresas: { data: [], error: null },
    profiles: { data: [], error: null },
  });
  const r = await filtrarDestinatariosInternos(sb, 'emp-1', ['a@b.com', 'c@d.com']);
  assertEquals(r.permitidos, []);
  assertEquals(r.recusados, ['a@b.com', 'c@d.com']);
});

Deno.test('lista vazia nao consulta o banco', async () => {
  const sb = sbFake({});
  const r = await filtrarDestinatariosInternos(sb, 'emp-1', []);
  assertEquals(r, { permitidos: [], recusados: [] });
});

Deno.test('erro na consulta de vinculo propaga em vez de liberar', async () => {
  const sb = sbFake({
    user_empresas: { data: null, error: { message: 'boom' } },
    profiles: { data: [], error: null },
  });
  await assertRejects(() => filtrarDestinatariosInternos(sb, 'emp-1', ['a@b.com']), Error, 'boom');
});
