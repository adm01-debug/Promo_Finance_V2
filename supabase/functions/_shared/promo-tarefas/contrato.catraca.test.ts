/**
 * Catraca do envelope único DENTRO do kit.
 *
 * As três catracas de contrato do projeto (`_shared/contract-coverage_test.ts`)
 * pulam `_shared/` de propósito — `if (entry.name === '_shared') continue` —,
 * e é justamente aqui que mora a validação de payload dos três webhooks HMAC
 * (`eventos-inbox`, `tarefas-inbox`, `tarefas-api`), porque as três edges só
 * montam o handler. Resultado: o kit respondia recusa de contrato como
 * `{ erro: 'x' }` em 400, sem nenhum teste reclamando.
 *
 * Esta catraca fecha esse ponto cego: no kit, recusa de payload sai por
 * `erroDeValidacao` (envelope `{ code, message, fields[] }`), nunca por
 * `json({ erro }, 400|422)` à mão.
 */
import { assertEquals } from 'jsr:@std/assert@1';

const KIT = new URL('./', import.meta.url);

/** Fontes do kit, sem os testes. */
async function fontesDoKit(): Promise<string[]> {
  const nomes: string[] = [];
  for await (const entry of Deno.readDir(KIT)) {
    if (!entry.isFile || !entry.name.endsWith('.ts')) continue;
    if (/\.test\.ts$|_test\.ts$/.test(entry.name)) continue;
    nomes.push(entry.name);
  }
  return nomes.sort();
}

Deno.test('kit: nenhuma recusa de payload monta `json({ erro }, 400|422)` a mao', async () => {
  const ofensores: string[] = [];
  for (const nome of await fontesDoKit()) {
    const fonte = await Deno.readTextFile(new URL(nome, KIT));
    // `json({ erro: ... }, 400)` / `, 422)` — a forma que o envelope unico substitui.
    for (const m of fonte.matchAll(/json\(\s*\{[^{}]*\berro\b[^{}]*\}\s*,\s*(400|422)\s*\)/g)) {
      ofensores.push(`${nome}: ${m[0].slice(0, 70)}`);
    }
  }
  assertEquals(
    ofensores,
    [],
    `Use erroDeValidacao() (envelope { code, message, fields[] }):\n  ${ofensores.join('\n  ')}`,
  );
});

Deno.test('kit: o envelope unico vem de _shared/contract-response.ts, nao de uma copia local', async () => {
  const http = await Deno.readTextFile(new URL('http.ts', KIT));
  assertEquals(http.includes("from '../contract-response.ts'"), true, 'http.ts nao importa o envelope canonico');
  assertEquals(http.includes('VALIDATION_ERROR_CODE'), true, 'http.ts nao usa o code canonico');
  // O code nao pode ser escrito a mao em lugar nenhum do kit: e constante do modulo canonico.
  const copias: string[] = [];
  for (const nome of await fontesDoKit()) {
    const fonte = await Deno.readTextFile(new URL(nome, KIT));
    if (/'VALIDATION_ERROR'|"VALIDATION_ERROR"/.test(fonte)) copias.push(nome);
  }
  assertEquals(copias, [], `Importe VALIDATION_ERROR_CODE em vez de repetir o literal: ${copias.join(', ')}`);
});

Deno.test('kit: todo handler que recusa payload importa erroDeValidacao', async () => {
  const semImporte: string[] = [];
  for (const nome of ['api.ts', 'inbox.ts', 'eventos.ts']) {
    const fonte = await Deno.readTextFile(new URL(nome, KIT));
    if (!fonte.includes('erroDeValidacao')) semImporte.push(nome);
  }
  assertEquals(semImporte, [], `Handlers sem o envelope unico: ${semImporte.join(', ')}`);
});
