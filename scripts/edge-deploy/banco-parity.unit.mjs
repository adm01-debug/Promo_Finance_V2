// Etapa E154 (alarme de banco): 12 casos da ordem, com arquivos simulados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { avaliarBanco, runBanco, versaoDoArquivo, isExcecao, versionesDoLedger } from './banco-parity.mjs';

const SHA = 'b'.repeat(40);
const A = '20270101000000_um.sql';
const B = '20270102000000_dois.sql';
const C = '20270103000000_tres.sql';

test('1. todas aplicadas => verified', () => {
  const r = avaliarBanco([A, B], ['20270101000000', '20270102000000']);
  assert.deepEqual(r.pendentes, []);
  assert.equal(r.ultimaAplicada, '20270102000000');
});

test('2. migration da main sem aplicação => pendente com arquivo e versão', () => {
  const r = avaliarBanco([A, B, C], ['20270101000000', '20270102000000']);
  assert.deepEqual(r.pendentes, [{ arquivo: C, versao: '20270103000000' }]);
});

test('3. versão no ledger sem arquivo no repo => divergente (relatório)', () => {
  const r = avaliarBanco([A], ['20270101000000', '20260101000000']);
  assert.deepEqual(r.divergentes, ['20260101000000']);
  assert.deepEqual(r.pendentes, []);
});

test('4. arquivo com sufixo descritivo compara pelo prefixo numérico', () => {
  assert.equal(versaoDoArquivo('20270101000000_estrutura_com_underscores.sql'), '20270101000000');
  const r = avaliarBanco(['20270101000000_kit_0.23.4.sql'], ['20270101000000']);
  assert.deepEqual(r.pendentes, []);
});

test('5. exclusões do gate não contam como pendentes e ficam listadas', () => {
  const r = avaliarBanco(['001_x.sql', '20241231000000_ledger.sql', '20260101000000_ledger_reconciliado.sql', A], ['20270101000000']);
  assert.deepEqual(r.pendentes, []);
  assert.equal(r.excluidos.length, 3);
  assert.equal(isExcecao('20260101000000_3f6c1c1e-1111-2222-3333-444444444444.sql'), true);
});

test('6. ledger vazio => não verificado (erro), nunca "em dia"', async () => {
  await comArquivos([A], '\n\n', async ({ ledgerPath, migrationsDir, outputPath }) => {
    await assert.rejects(
      () => runBanco({ ledgerPath, migrationsDir, outputPath, mainSha: SHA }),
      /não verificado/,
    );
  });
});

test('7. arquivo fora de supabase/migrations não é lido como migration', async () => {
  await comArquivos([A, 'leiame.txt'], '20270101000000', async ({ ledgerPath, migrationsDir, outputPath }) => {
    const a = await runBanco({ ledgerPath, migrationsDir, outputPath, mainSha: SHA });
    assert.equal(a.versions_locais, 1);
    assert.equal(a.verified, true);
  });
});

test('8. atestação grava sha da main, última aplicada e pendentes', async () => {
  await comArquivos([A, B], `20270101000000\n20270102000000\n`, async ({ ledgerPath, migrationsDir, outputPath }) => {
    const a = await runBanco({ ledgerPath, migrationsDir, outputPath, mainSha: SHA });
    const gravada = JSON.parse(readFileSync(outputPath, 'utf8'));
    assert.equal(gravada.main_sha, SHA);
    assert.equal(gravada.alvo, 'banco');
    assert.equal(gravada.ultima_aplicada, '20270102000000');
    assert.equal(a.verified, true);
    assert.ok(gravada.checked_at);
  });
});

test('9. ledger com linha em branco e ordem preservada', () => {
  assert.deepEqual(versionesDoLedger(' 20270101 \n\n20270102\nxx'), ['20270101', '20270102']);
});

test('10. duas execuções com o mesmo atraso dão o mesmo resultado', () => {
  const r1 = avaliarBanco([A, B], ['20270101000000']);
  const r2 = avaliarBanco([A, B], ['20270101000000']);
  assert.deepEqual(r1, r2);
});

test('11. pendente e divergente ao mesmo tempo: só pendente falha', async () => {
  await comArquivos([A, B], '20260101000000', async ({ ledgerPath, migrationsDir, outputPath }) => {
    const a = await runBanco({ ledgerPath, migrationsDir, outputPath, mainSha: SHA });
    assert.equal(a.verified, false);
    assert.equal(a.pendentes.length, 2);
    assert.deepEqual(a.divergentes, ['20260101000000']);
  });
});

test('12. versões ordenáveis como texto (timestamps de 14 dígitos)', () => {
  const r = avaliarBanco([C, A, B], ['20270101000000']);
  assert.deepEqual(r.pendentes.map((p) => p.arquivo), [B, C]);
  assert.equal(r.ultimaAplicada, '20270101000000');
});

async function comArquivos(arquivos, ledger, fn) {
  const dir = mkdtempSync(resolve(tmpdir(), 'e154-banco-'));
  try {
    const migrationsDir = join(dir, 'migrations');
    mkdirSync(migrationsDir);
    for (const a of arquivos) writeFileSync(join(migrationsDir, a), 'select 1;\n');
    const ledgerPath = join(dir, 'ledger.txt');
    writeFileSync(ledgerPath, ledger);
    const outputPath = join(dir, 'atestacao.json');
    await fn({ dir, ledgerPath, migrationsDir, outputPath });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}