#!/usr/bin/env node
/**
 * Etapa 030 do plano (docs/qa/04-PLANO.md) — achado ACH-INF-01.
 *
 * O lockfile esteve publicado com enderecos do cache privado do Lovable
 * (`europe-west4-npm.pkg.dev/lovable-core-prod/sandbox-npm-cache` e
 * `europe-west1-npm.pkg.dev`). Quem clonasse o repo fora daquele sandbox
 * recebia 403 no CONNECT e o `bun install` morria. A etapa 028 regerou o
 * `bun.lock` contra o npm publico; este gate impede que o endereco volte.
 *
 * Olha SO o lockfile: README e docs citam o host de proposito e virariam
 * falso positivo se a varredura fosse no repositorio inteiro.
 *
 * Uso: node scripts/ci/check-lockfile-privado.mjs [arquivo]
 * Saida: 0 = limpo, 1 = achou endereco privado (com a contagem e a primeira linha).
 */
import { readFileSync } from 'node:fs';

const ARQUIVO = process.argv[2] ?? 'bun.lock';
const HOSTS = [
  'pkg.dev',
  'lovable-core-prod',
  'sandbox-npm-cache',
];

let conteudo;
try {
  conteudo = readFileSync(ARQUIVO, 'utf8');
} catch {
  console.error(`::error::${ARQUIVO} nao encontrado.`);
  process.exit(1);
}

const linhas = conteudo.split('\n');
const ofensivas = linhas
  .map((linha, i) => ({ linha, numero: i + 1 }))
  .filter(({ linha }) => HOSTS.some((host) => linha.includes(host)));

if (ofensivas.length === 0) {
  console.log(`ok: ${ARQUIVO} sem endereco de registry privado (${linhas.length} linhas).`);
  process.exit(0);
}

console.error(
  `::error::${ARQUIVO} tem ${ofensivas.length} linha(s) apontando para registry privado (${HOSTS.join(', ')}).`,
);
console.error(`Primeira ocorrencia, linha ${ofensivas[0].numero}:`);
console.error(ofensivas[0].linha.trim().slice(0, 300));
console.error(
  'Regerar com `bun install --registry https://registry.npmjs.org` e revisar o diff (etapas 028/029).',
);
process.exit(1);
