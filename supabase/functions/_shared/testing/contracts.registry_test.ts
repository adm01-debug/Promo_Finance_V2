/** E-163: o registry cobre todas as funções e não diverge do config.toml. */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { CONTRATOS_ORFAOS, REGISTRY } from './contracts.registry.ts';

const FUNCOES = new URL('../../', import.meta.url);

async function pastasComIndex(): Promise<string[]> {
  const nomes: string[] = [];
  for await (const e of Deno.readDir(FUNCOES)) {
    if (!e.isDirectory || e.name.startsWith('_')) continue;
    try {
      await Deno.stat(new URL(`${e.name}/index.ts`, FUNCOES));
      nomes.push(e.name);
    } catch {
      // pasta sem index.ts não é função
    }
  }
  return nomes.sort();
}

/** `verify_jwt` efetivo: config da pasta > `supabase/config.toml` > padrão (true). */
async function verifyJwtEfetivo(): Promise<Map<string, boolean>> {
  const raiz = await Deno.readTextFile(new URL('../config.toml', FUNCOES));
  const mapa = new Map<string, boolean>();
  const secoes = raiz.split(/^\[/m);
  for (const secao of secoes) {
    const nome = /^functions\.([\w-]+)\]/.exec(secao)?.[1];
    if (!nome) continue;
    const v = /verify_jwt\s*=\s*(true|false)/.exec(secao)?.[1];
    mapa.set(nome, v !== 'false');
  }
  for (const nome of await pastasComIndex()) {
    try {
      const local = await Deno.readTextFile(new URL(`${nome}/config.toml`, FUNCOES));
      const v = /verify_jwt\s*=\s*(true|false)/.exec(local)?.[1];
      if (v) mapa.set(nome, v === 'true');
    } catch {
      // sem config local
    }
  }
  return mapa;
}

Deno.test('E-163: toda pasta de função está no registry (e só elas)', async () => {
  const disco = await pastasComIndex();
  const registradas = REGISTRY.map((e) => e.name);
  const semRegistro = disco.filter((n) => !registradas.includes(n));
  const fantasmas = registradas.filter((n) => !disco.includes(n));
  assertEquals(semRegistro, [], `registre em contracts.registry.ts: ${semRegistro.join(', ')}`);
  assertEquals(fantasmas, [], `pastas removidas, tire do registry: ${fantasmas.join(', ')}`);
  assertEquals(new Set(registradas).size, registradas.length, 'nome duplicado no registry');
  assertEquals(CONTRATOS_ORFAOS, [], 'CONTRATOS com nome fora de FUNCOES');
});

Deno.test('E-163: verifyJwt do registry espelha o config.toml', async () => {
  const efetivo = await verifyJwtEfetivo();
  const divergentes = REGISTRY.filter((e) => (efetivo.get(e.name) ?? true) !== e.verifyJwt).map(
    (e) => `${e.name} (config=${efetivo.get(e.name) ?? true}, registry=${e.verifyJwt})`
  );
  assertEquals(divergentes, []);
});

Deno.test('E-163: webhook com HMAC não pode exigir JWT do gateway', () => {
  const errados = REGISTRY.filter((e) => e.auth === 'hmac' && e.verifyJwt).map((e) => e.name);
  assertEquals(errados, [], 'o provedor não envia JWT do Supabase');
});

Deno.test('E-163: toda entrada com contrato carrega schema e handler reais', async () => {
  const comContrato = REGISTRY.filter((e) => e.contrato);
  assert(comContrato.length >= 10, `esperava 10+ contratos, achei ${comContrato.length}`);
  for (const entrada of comContrato) {
    const schema = await entrada.contrato!.schema();
    assert(typeof schema?.safeParse === 'function', `${entrada.name}: schema inválido`);
    const { handler } = await entrada.contrato!.montar();
    assertEquals(typeof handler, 'function', `${entrada.name}: handler inválido`);
  }
});
