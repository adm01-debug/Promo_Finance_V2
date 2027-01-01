// Etapa E154 (alarme de publicação): 12 casos da ordem, todos com dados simulados —
// nenhuma chamada de rede, nenhuma produção tocada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { lerEsperadas, lerRemotas, avaliarParidade, runParidade } from './publicacao-parity.mjs';

const SHA = 'a'.repeat(40);

function esperada(nome, dia = '2026-12-01') {
  return { name: nome, last_commit: { iso: `${dia}T10:00:00-03:00`, dia, sha: SHA } };
}
function remota(nome, dia = '2026-12-02', status = 'ACTIVE') {
  return { slug: nome, status, created_at: `${dia}T12:00:00.000Z` };
}

// 1. Toda função da main publicada e em dia => verified.
test('1. paridade completa => verified', () => {
  const r = avaliarParidade(lerEsperadas({ functions: [esperada('a'), esperada('b')] }), lerRemotas([remota('a'), remota('b')]));
  assert.equal(r.ausentes.length, 0);
  assert.equal(r.velhas.length, 0);
});

// 2. Função na main e ausente do remoto => aponta a função pelo nome.
test('2. ausente detectada pelo nome', () => {
  const r = avaliarParidade(lerEsperadas({ functions: [esperada('a'), esperada('fantasma')] }), lerRemotas([remota('a')]));
  assert.deepEqual(r.ausentes.map((x) => x.fn), ['fantasma']);
});

// 3. Remoto com status diferente de ACTIVE não conta como publicada.
test('3. status remoto não ativo = ausente', () => {
  const r = avaliarParidade(lerEsperadas({ functions: [esperada('a')] }), lerRemotas([remota('a', '2026-12-02', 'FAILED')]));
  assert.equal(r.ausentes.length, 1);
  assert.match(r.ausentes[0].motivo, /FAILED/);
});

// 4. Commit na main posterior à publicação => desatualizada com as duas datas.
test('4. função velha com datas', () => {
  const r = avaliarParidade(lerEsperadas({ functions: [esperada('a', '2026-12-05')] }), lerRemotas([remota('a', '2026-12-02')]));
  assert.deepEqual(r.velhas, [{ fn: 'a', publicado: '2026-12-02', ultimo_commit: '2026-12-05', sha: SHA }]);
});

// 5. Commit no mesmo dia da publicação não conta como velha (hora UTC × local).
test('5. mesmo dia não é velha', () => {
  const r = avaliarParidade(lerEsperadas({ functions: [esperada('a', '2026-12-02')] }), lerRemotas([remota('a', '2026-12-02')]));
  assert.equal(r.velhas.length, 0);
});

// 6. Remoto sem created_at => sem comparação, não vira falso alarme.
test('6. remoto sem created_at => sem_comparacao', () => {
  const r = avaliarParidade(lerEsperadas({ functions: [esperada('a', '2026-12-05')] }), lerRemotas([{ slug: 'a', status: 'ACTIVE' }]));
  assert.equal(r.semComparacao.length, 1);
  assert.equal(r.velhas.length, 0);
});

// 7. Esperada sem data de commit => sem comparação, não vira falso alarme.
test('7. esperada sem data => sem_comparacao', () => {
  const r = avaliarParidade(lerEsperadas({ functions: [{ name: 'a' }] }), lerRemotas([remota('a')]));
  assert.equal(r.semComparacao.length, 1);
});

// 8. Remoto em formato objeto {functions:[...]} e lista de strings são aceitos.
test('8. formatos tolerados do inventário remoto', () => {
  const obj = lerRemotas({ functions: [{ name: 'x', status: 'DEPLOYED', created_at: '2026-12-02T00:00:00Z' }] });
  assert.deepEqual(obj.map((f) => f.nome), ['x']);
  assert.equal(obj[0].status, 'DEPLOYED');
  assert.equal(lerRemotas(['y'])[0].nome, 'y');
});

// 9. Inventário remoto inválido => erro explícito (não atestado verde vazio).
test('9. remoto inválido quebra', () => {
  assert.throws(() => lerRemotas({ nope: true }), /inventário remoto inválido/);
});

// 10. Lista esperada inválida ou sem nome => erro explícito.
test('10. esperada inválida quebra', () => {
  assert.throws(() => lerEsperadas({ functions: [{ last_commit: {} }] }), /sem nome/);
  assert.throws(() => lerEsperadas([]), /lista esperada inválida/);
});

// 11. Função publicada que não existe mais na main => sobra listada, sem falhar.
test('11. remoto sobrando nao falha', async () => {
  const a = await runParidadeComDados([esperada('a')], [remota('a'), remota('retirada')]);
  assert.deepEqual(a.remotas_sem_arquivo_local, ['retirada']);
  assert.equal(a.verified, true);
});

// 12. runParidade grava a atestação com o sha da main e falha quando há ausente.
test('12. atestação gravada e verified=false com ausente', async () => {
  const a = await runParidadeComDados([esperada('a'), esperada('b')], [remota('a')]);
  assert.equal(a.main_sha, SHA);
  assert.equal(a.verified, false);
  assert.equal(a.etapa, 'E154');
});

async function runParidadeComDados(esperadas, remotas) {
  const dir = mkdtempSync(resolve(tmpdir(), 'e154-'));
  try {
    const expectedPath = resolve(dir, 'expected.json');
    const remotePath = resolve(dir, 'remote.json');
    const outputPath = resolve(dir, 'atestacao.json');
    writeFileSync(expectedPath, JSON.stringify({ functions: esperadas }));
    writeFileSync(remotePath, JSON.stringify(remotas));
    const a = await runParidade({ expectedPath, remotePath, outputPath, mainSha: SHA });
    const gravada = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.equal(gravada.main_sha, SHA);
    assert.equal(gravada.verified, a.verified);
    assert.ok(gravada.checked_at);
    return a;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}