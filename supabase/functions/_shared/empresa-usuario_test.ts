import { assertEquals, assertRejects } from 'https://deno.land/x/std@0.208.0/assert/mod.ts';
import { resolverEmpresaDoUsuario } from './empresa-usuario.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';

type Resposta = { data: unknown; error: { message: string } | null };

// Encadeamento minimo do PostgREST: cada filtro devolve o proprio builder e a
// chamada final (`maybeSingle`) entrega a resposta programada.
function clienteFake(resposta: Resposta): SupabaseClient {
  const builder: Record<string, unknown> = {};
  for (const metodo of ['select', 'eq', 'order', 'limit']) {
    builder[metodo] = () => builder;
  }
  builder.maybeSingle = () => Promise.resolve(resposta);
  return { from: () => builder } as unknown as SupabaseClient;
}

Deno.test('resolve a unica empresa ativa vinculada ao usuario', async () => {
  const cliente = clienteFake({ data: { empresa_id: 'emp-1', is_default: true }, error: null });
  assertEquals(await resolverEmpresaDoUsuario(cliente, 'user-1'), 'emp-1');
});

Deno.test('com dois vinculos devolve a empresa padrao do usuario', async () => {
  // A consulta ordena por is_default desc e limita a 1: o fake devolve a linha
  // que o Postgres entregaria nesse caso.
  const cliente = clienteFake({
    data: { empresa_id: 'emp-padrao', is_default: true },
    error: null,
  });
  assertEquals(await resolverEmpresaDoUsuario(cliente, 'user-1'), 'emp-padrao');
});

Deno.test('usuario sem vinculo ativo lança erro explicando o que vincular', async () => {
  const cliente = clienteFake({ data: null, error: null });
  await assertRejects(
    () => resolverEmpresaDoUsuario(cliente, 'user-1'),
    Error,
    'nao tem empresa ativa vinculada em user_empresas'
  );
});

Deno.test('erro na consulta é propagado com o contexto da resolucao', async () => {
  const cliente = clienteFake({ data: null, error: { message: 'timeout' } });
  await assertRejects(
    () => resolverEmpresaDoUsuario(cliente, 'user-1'),
    Error,
    'resolver empresa do usuario: timeout'
  );
});
