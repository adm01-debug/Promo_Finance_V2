import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APOSENTADOS, relatorio } from './check-papel-vocabulario.mjs';
import { readFileSync } from 'node:fs';

// O modulo exporta a tabela de mapeamento e o formatador; a varredura em si roda
// sobre o repositorio. Aqui o oraculo e o mapa + o detector de literal, que e o
// que decide se um rotulo conta como codigo.

const RE = (rotulos) => new RegExp(`(['"\`])(${rotulos.join('|')})\\1`, 'g');

function detectar(linha) {
  return [...linha.matchAll(RE(Object.keys(APOSENTADOS)))].map((m) => m[2]);
}

test('024: rotulos aposentados mapeiam 1:1 para o vocabulario canonico', () => {
  assert.deepEqual(APOSENTADOS, {
    manager: 'financeiro',
    operator: 'operacional',
    viewer: 'visualizador',
  });
});

test('024: literal de papel aposentado e detectado no codigo', () => {
  assert.deepEqual(detectar(`hasRole(['manager'])`), ['manager']);
  assert.deepEqual(detectar(`const r = "operator";`), ['operator']);
  assert.deepEqual(detectar('const r = `viewer`;'), ['viewer']);
});

test('024: rotulo canonico, prefixo maior e palavra solta nao sao acusados', () => {
  assert.deepEqual(detectar(`hasRole(['financeiro', 'operacional', 'visualizador'])`), []);
  assert.deepEqual(detectar(`hasRole(['admins'])`), []);
  assert.deepEqual(detectar(`const operational = true;`), []);
  assert.deepEqual(detectar(`// comentario sobre manager`), []);
});

test('024: relatorio cita arquivo, linha e o substituto', () => {
  const [linha] = relatorio([
    { arquivo: 'src/a.ts', linha: 7, rotulo: 'viewer', trecho: "x('viewer')" },
  ]);
  assert.match(linha, /^src\/a\.ts:7: rotulo aposentado 'viewer' — use 'visualizador'/);
});

test('024: o proprio front nao tem rotulo aposentado (estado que o gate exige)', () => {
  const fonte = readFileSync('src/hooks/useStartupDiagnostic.ts', 'utf8');
  assert.deepEqual(detectar(fonte), []);
});
