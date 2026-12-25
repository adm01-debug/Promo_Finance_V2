#!/usr/bin/env node
/**
 * Gate: a migration que a PR adiciona nao pode colidir com outra migration.
 *
 * Por que existe. O AGENTS.md (secao 4) exige timestamp `YYYYMMDDHHmmss`
 * estritamente crescente, mas nada checava isso na PR. A auditoria de
 * 23/12/2026 mediu, em PRs ABERTAS ao mesmo tempo:
 *   - #1316 com `20261224000700_fin13_auditoria_arquivada_em_vez_de_apagada.sql`
 *     e #1309 com `20261224000700_fin17_n8n_configs_so_admin.sql` — mesmo
 *     timestamp em duas PRs; quem mergear por ultimo entra fora de ordem e o
 *     replay do zero passa a depender de qual arquivo o `ls` devolve primeiro;
 *   - #1293 com `20261224000300`, MENOR que o maior timestamp ja na `main`
 *     (`20261224000600`) — viola "estritamente crescente" mesmo sem duplicata.
 * Nos dois casos a CI estava verde: a colisao so aparecia no replay, depois do
 * merge. Este gate antecipa isso para a PR.
 *
 * O que reprova, nesta ordem de clareza na mensagem:
 *   1. duplicata de timestamp DENTRO do proprio diff da PR;
 *   2. timestamp menor ou igual ao maior timestamp ja presente na base (`main`);
 *   3. colisao com migration de OUTRA PR aberta (API do GitHub).
 *
 * A checagem 3 depende de rede e de token. Quando a API nao responde (PR de
 * fork, rate limit, token sem escopo) ela vira AVISO e nao derruba o build —
 * as checagens 1 e 2 sao offline e continuam valendo. Colisao CONFIRMADA pela
 * API derruba o build.
 *
 * Contrato: sai 0 quando nao ha colisao (PR sem migration tambem sai 0).
 * Qualquer achado sai 1, com arquivo, timestamp e o que colidiu com o que.
 *
 * Uso: node scripts/ci/check-colisao-migration.mjs
 * Env: BASE (default `origin/main`), GITHUB_REPOSITORY, GITHUB_TOKEN,
 *      PR_NUMBER (sem ele, a checagem 3 vira aviso).
 */
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = 'supabase/migrations';
const NOME = /^(\d{14})_.*\.sql$/;

/** Timestamp `YYYYMMDDHHmmss` do nome do arquivo, ou null se o nome nao segue o padrao. */
export function timestampDe(caminho) {
  const nome = String(caminho ?? '')
    .replaceAll('\\', '/')
    .split('/')
    .pop();
  const achado = NOME.exec(nome ?? '');
  return achado ? achado[1] : null;
}

/** Filtra `supabase/migrations/*.sql` com timestamp valido e devolve `{ arquivo, ts }`. */
export function migrationsDe(caminhos) {
  const saida = [];
  for (const bruto of caminhos ?? []) {
    const arquivo = String(bruto ?? '')
      .trim()
      .replaceAll('\\', '/');
    if (!arquivo.startsWith(`${DIR}/`)) continue;
    const ts = timestampDe(arquivo);
    if (ts) saida.push({ arquivo, ts });
  }
  return saida;
}

/** Maior timestamp de uma lista de caminhos de migration (string de 14 digitos) ou null. */
export function maiorTimestamp(caminhos) {
  let maior = null;
  for (const { ts } of migrationsDe(caminhos)) {
    if (maior === null || ts > maior) maior = ts;
  }
  return maior;
}

/**
 * Avalia as tres colisoes.
 *
 * @param {object} entrada
 * @param {string[]} entrada.doPR      caminhos das migrations que a PR adiciona
 * @param {string|null} entrada.maxBase maior timestamp ja na base (`main`)
 * @param {Array<{numero:number|string, arquivos:string[]}>|null} entrada.outrasPRs
 *        migrations das outras PRs abertas; `null` = API indisponivel (vira aviso)
 * @returns {{codigo:0|1, erros:string[], avisos:string[]}}
 */
export function avaliar({ doPR = [], maxBase = null, outrasPRs = null } = {}) {
  const erros = [];
  const avisos = [];
  const minhas = migrationsDe(doPR);

  if (minhas.length === 0) {
    return { codigo: 0, erros, avisos };
  }

  // 1. duplicata dentro do proprio diff
  const porTs = new Map();
  for (const m of minhas) {
    if (!porTs.has(m.ts)) porTs.set(m.ts, []);
    porTs.get(m.ts).push(m.arquivo);
  }
  for (const [ts, arquivos] of [...porTs].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (arquivos.length > 1) {
      erros.push(
        `Timestamp ${ts} repetido dentro desta PR: ${arquivos.sort().join(', ')}. ` +
          'Renomeie uma delas para um timestamp maior.'
      );
    }
  }

  // 2. timestamp <= maior da base
  if (maxBase) {
    for (const m of [...minhas].sort((a, b) => (a.ts < b.ts ? -1 : 1))) {
      if (m.ts <= maxBase) {
        erros.push(
          `${m.arquivo} tem timestamp ${m.ts}, ${m.ts === maxBase ? 'igual ao' : 'menor que o'} ` +
            `maior timestamp ja na base (${maxBase}). AGENTS.md secao 4 exige estritamente ` +
            'crescente: renomeie para um timestamp maior.'
        );
      }
    }
  }

  // 3. colisao com outra PR aberta
  if (outrasPRs === null) {
    avisos.push(
      'Nao foi possivel listar as migrations das outras PRs abertas (fork, rate limit ou ' +
        'token sem escopo). Colisao entre PRs NAO foi verificada; as checagens 1 e 2 rodaram.'
    );
  } else {
    const meusTs = new Map(minhas.map((m) => [m.ts, m.arquivo]));
    const colisoes = [];
    for (const pr of outrasPRs) {
      for (const outra of migrationsDe(pr?.arquivos)) {
        const meu = meusTs.get(outra.ts);
        if (meu) colisoes.push({ ts: outra.ts, meu, pr: pr.numero, dela: outra.arquivo });
      }
    }
    for (const c of colisoes.sort((a, b) => (a.ts < b.ts ? -1 : 1))) {
      erros.push(
        `Timestamp ${c.ts} de ${c.meu} ja esta na PR aberta #${c.pr} (${c.dela}). ` +
          'Renomeie a sua para um timestamp maior.'
      );
    }
  }

  return { codigo: erros.length > 0 ? 1 : 0, erros, avisos };
}

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

function migrationsDoDiff(base) {
  try {
    return git(['diff', '--name-only', '--diff-filter=AR', `${base}...HEAD`, '--', DIR]);
  } catch {
    // Sem base comparavel (checkout raso, ref ausente): nao inventa achado.
    return [];
  }
}

function migrationsDaBase(base) {
  try {
    return git(['ls-tree', '-r', '--name-only', base, '--', DIR]);
  } catch {
    return [];
  }
}

/** Migrations das outras PRs abertas via API do GitHub. `null` quando a API nao responde. */
export async function buscarOutrasPRs({
  repo = process.env.GITHUB_REPOSITORY,
  token = process.env.GITHUB_TOKEN,
  prAtual = process.env.PR_NUMBER,
  buscar = globalThis.fetch,
  limite = 50,
} = {}) {
  if (!repo || !token || !prAtual) return null;
  const cabecalhos = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  try {
    const lista = await buscar(
      `https://api.github.com/repos/${repo}/pulls?state=open&per_page=100`,
      { headers: cabecalhos }
    );
    if (!lista?.ok) return null;
    const prs = (await lista.json())
      .filter((p) => String(p?.number) !== String(prAtual))
      .slice(0, limite);
    const saida = [];
    for (const pr of prs) {
      const resp = await buscar(
        `https://api.github.com/repos/${repo}/pulls/${pr.number}/files?per_page=100`,
        { headers: cabecalhos }
      );
      if (!resp?.ok) return null;
      const arquivos = (await resp.json()).map((f) => f?.filename).filter(Boolean);
      saida.push({ numero: pr.number, arquivos });
    }
    return saida;
  } catch {
    return null;
  }
}

async function main() {
  const base = process.env.BASE || 'origin/main';
  const doPR = migrationsDoDiff(base);
  const maxBase = maiorTimestamp(migrationsDaBase(base));
  const outrasPRs = doPR.length === 0 ? [] : await buscarOutrasPRs();

  const { codigo, erros, avisos } = avaliar({ doPR, maxBase, outrasPRs });

  for (const aviso of avisos) console.log(`::warning::${aviso}`);
  for (const erro of erros) console.error(`::error::${erro}`);

  if (codigo === 0) {
    console.log(
      doPR.length === 0
        ? 'Colisao de migration: PR sem migration nova — nada a checar.'
        : `Colisao de migration: 0 achado(s) em ${doPR.length} migration(s) da PR ` +
            `(maior na base: ${maxBase ?? 'nenhuma'}).`
    );
  } else {
    console.error(`\n${erros.length} colisao(oes) de timestamp de migration.`);
  }
  return codigo;
}

function ehEntrada() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (ehEntrada()) {
  process.exitCode = await main();
}
