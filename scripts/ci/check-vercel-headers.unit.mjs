// Testes do gate de cabecalhos do vercel.json.
// node --test scripts/ci/check-vercel-headers.unit.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { analisar, parseCsp } from './check-vercel-headers.mjs';

const AQUI = fileURLToPath(new URL('.', import.meta.url));
const GATE = join(AQUI, 'check-vercel-headers.mjs');

const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'self'";

const BASELINE = {
  headers: [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
      ],
    },
    { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=1' }] },
  ],
  csp: {
    source: '/(.*)',
    diretivas: {
      'default-src': ["'self'"],
      'script-src': ["'self'", "'unsafe-inline'"],
      'object-src': ["'none'"],
      'frame-ancestors': ["'self'"],
    },
  },
};

const REAL = {
  headers: [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
        { key: 'Content-Security-Policy', value: CSP },
      ],
    },
    { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=1' }] },
  ],
};

/** Copia real com uma alteracao de cabecalho simples ou de CSP. */
function comCsp(valor) {
  const clone = structuredClone(REAL);
  clone.headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value = valor;
  return clone;
}

test('estado atual passa', () => {
  assert.deepEqual(analisar(REAL.headers, BASELINE), []);
});

test('cabecalho removido reprova nomeando o cabecalho', () => {
  const real = structuredClone(REAL);
  real.headers[0].headers = real.headers[0].headers.filter((h) => h.key !== 'Strict-Transport-Security');
  const achados = analisar(real.headers, BASELINE);
  assert.equal(achados.length, 1);
  assert.match(achados[0], /Strict-Transport-Security' foi removido/);
});

test('valor alterado reprova mostrando esperado e atual', () => {
  const real = structuredClone(REAL);
  real.headers[0].headers[0].value = 'DENY';
  const achados = analisar(real.headers, BASELINE);
  assert.equal(achados.length, 1);
  assert.match(achados[0], /X-Frame-Options' mudou: esperado 'SAMEORIGIN', atual 'DENY'/);
});

test('source removido reprova', () => {
  const real = structuredClone(REAL);
  real.headers = real.headers.filter((b) => b.source !== '/assets/(.*)');
  assert.match(analisar(real.headers, BASELINE).join('\n'), /bloco de source '\/assets\/\(\.\*\)' foi removido/);
});

test('source novo reprova', () => {
  const real = structuredClone(REAL);
  real.headers.push({ source: '/api/(.*)', headers: [] });
  assert.match(analisar(real.headers, BASELINE).join('\n'), /source novo '\/api\/\(\.\*\)'/);
});

test("perder object-src 'none' reprova (afrouxamento real)", () => {
  const achados = analisar(
    comCsp("default-src 'self'; script-src 'self' 'unsafe-inline'; frame-ancestors 'self'").headers,
    BASELINE,
  );
  assert.equal(achados.length, 1);
  assert.match(achados[0], /diretiva 'object-src' foi removida/);
});

test('host novo em connect-src reprova como afrouxamento', () => {
  const real = structuredClone(REAL);
  real.headers[0].headers[2].value += '; connect-src https://tracker.example';
  const achados = analisar(real.headers, BASELINE);
  assert.match(achados.join('\n'), /diretiva nova 'connect-src'/);
  assert.deepEqual(analisar(comCsp(REAL.headers[0].headers[2].value).headers, BASELINE), []);
});

test('token novo em diretiva existente reprova com a palavra afrouxamento', () => {
  const achados = analisar(
    comCsp("default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.example; object-src 'none'; frame-ancestors 'self'").headers,
    BASELINE,
  );
  assert.equal(achados.length, 1);
  assert.match(achados[0], /'script-src' ganhou https:\/\/cdn\.example \(afrouxamento\)/);
});

test('CSP removida reprova', () => {
  const real = structuredClone(REAL);
  real.headers[0].headers = real.headers[0].headers.filter((h) => h.key !== 'Content-Security-Policy');
  assert.match(analisar(real.headers, BASELINE).join('\n'), /Content-Security-Policy \[source=\/\(\.\*\)\]: cabecalho removido/);
});

test('baseline sem CSP reprova (a politica mais sensivel nao pode ficar sem gate)', () => {
  const semCsp = { headers: BASELINE.headers };
  assert.match(analisar(REAL.headers, semCsp).join('\n'), /baseline nao tem CSP congelada/);
});

test('headers ausente ou fora de formato reprova', () => {
  assert.match(analisar(undefined, BASELINE).join('\n'), /sem a chave `headers` em formato de lista/);
  assert.match(analisar(REAL.headers, {}).join('\n'), /sem a chave `headers` em formato de lista/);
});

test('parseCsp normaliza caixa da diretiva e preserva os tokens', () => {
  const mapa = parseCsp("Default-Src 'self';;  object-src 'none'");
  assert.deepEqual([...mapa.keys()], ['default-src', 'object-src']);
  assert.deepEqual(mapa.get('object-src'), ["'none'"]);
});

// O contrato de saida do script: baseline ausente ou corrompido NUNCA aprova.
test('script real em diretorio vazio sai 1 (vercel.json ausente)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vercel-headers '));
  try {
    const proc = spawnSync(process.execPath, [GATE], { cwd: dir, encoding: 'utf8' });
    assert.equal(proc.status, 1, proc.stdout + proc.stderr);
    assert.match(proc.stderr, /vercel\.json ausente ou ilegivel/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('script real com JSON corrompido sai 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'vercel-headers '));
  try {
    writeFileSync(join(dir, 'vercel.json'), '{ "headers": [');
    const proc = spawnSync(process.execPath, [GATE], { cwd: dir, encoding: 'utf8' });
    assert.equal(proc.status, 1, proc.stdout + proc.stderr);
    assert.match(proc.stderr, /corrompido/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('script real no repositorio atual sai 0', () => {
  const proc = spawnSync(process.execPath, [GATE], { cwd: join(AQUI, '..', '..'), encoding: 'utf8' });
  assert.equal(proc.status, 0, proc.stdout + proc.stderr);
});
