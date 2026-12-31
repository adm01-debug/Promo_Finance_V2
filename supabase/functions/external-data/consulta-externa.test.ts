import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { fakeEnv, fakeSupabase, invoke } from '../_shared/testing/contract-harness.ts';
import { createHandler } from './index.ts';

/** Consulta a listagem com o banco externo simulado e devolve o select e o range usados. */
async function consultaExterna(query: string) {
  const usado: { campos: string; range: number[] } = { campos: '', range: [] };
  const base = fakeSupabase({
    tabelas: {
      user_empresas: [{ empresa_id: 'empresa-1', ativo: true }],
      user_roles: [{ role: 'admin' }],
    },
    auth: { getUser: async () => ({ data: { user: { id: 'user-1' } }, error: null }) },
  });
  const resultado = { data: [], error: null, count: 0 };
  const consulta: Record<string, unknown> = {
    select: (campos: string) => ((usado.campos = campos), consulta),
    range: (de: number, ate: number) => ((usado.range = [de, ate]), Promise.resolve(resultado)),
  };
  for (const m of ['eq', 'is', 'or', 'order']) consulta[m] = () => consulta;
  const handler = createHandler({
    env: fakeEnv({
      EXTERNAL_SUPABASE_URL: 'https://externo.exemplo',
      EXTERNAL_SUPABASE_SERVICE_KEY: 'chave-externa',
    }).get,
    clientDoUsuario: () => base.client,
    clientExterno: () => ({ from: () => consulta }) as unknown as typeof base.client,
  });
  const r = await invoke(handler, {
    method: 'GET',
    path: `/external-data?${query}`,
    headers: { Authorization: 'Bearer jwt-do-usuario' },
  });
  return { ...usado, status: r.status };
}

Deno.test(
  'external-data: fornecedores não pedem observacoes, que só existe em customers',
  async () => {
    const fornecedores = await consultaExterna('tabela=fornecedores');
    assertEquals(fornecedores.status, 200);
    assertEquals(fornecedores.campos.includes('suppliers(ramo_atividade,'), true);
    assertEquals(fornecedores.campos.includes('observacoes'), false);
    assertEquals((await consultaExterna('tabela=clientes')).campos.includes('observacoes'), true);
  }
);

Deno.test('external-data: limit vai até 200 e valor inválido volta ao padrão', async () => {
  assertEquals((await consultaExterna('tabela=clientes&limit=200')).range, [0, 199]);
  assertEquals((await consultaExterna('tabela=clientes&limit=9999')).range, [0, 199]);
  assertEquals((await consultaExterna('tabela=clientes&limit=abc')).range, [0, 49]);
});
