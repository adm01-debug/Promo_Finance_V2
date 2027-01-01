#!/usr/bin/env node
// Etapa E154: alarme de banco — migration da main que ainda não foi aplicada.
//
// Entrada: arquivo com as versões do ledger de produção (uma por linha, saída de
//   `select version from supabase_migrations.schema_migrations order by version`)
//   e a lista de arquivos de supabase/migrations/.
// Saída: atestação com pendentes (no repo, fora do ledger) e divergentes (no
//   ledger, sem arquivo no repo), mais as exclusões aplicadas — as mesmas do gate
//   "divergência histórica do ledger" de prod-migrate.yml e do job migration-parity.
//
// Regra de sinal: pendente = a mudança aprovada na main ainda não está no banco
// (acionável, avisa). Divergente = histórico; só relatório, não avisa.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Artefatos fora do fluxo rastreável do ledger. Manter sincronizado com
// prod-migrate.yml ("Gate — divergência histórica do ledger") e schema-drift.yml.
export const EXCECOES = [
  /^00[1-3]_/,
  /^2024123100000[01]_/,
  /^2025123100000[123]_/,
  /^202512310000[123]00_/,
  /_ledger_reconciliado\.sql$/,
  /_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.sql$/,
];

// Prefixo numérico é a versão; o que vem depois do "_" é só descrição.
export function versaoDoArquivo(nome) {
  const m = /^(\d+)/.exec(nome);
  return m ? m[1] : null;
}

export function isExcecao(nome) {
  return EXCECOES.some((re) => re.test(nome));
}

export function versionesDoLedger(texto) {
  return texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^\d+$/.test(l));
}

export function avaliarBanco(arquivos, ledger) {
  const aplicadas = new Set(ledger);
  const pendentes = [];
  const excluidos = [];
  for (const nome of arquivos.filter((a) => a.endsWith('.sql')).sort()) {
    if (isExcecao(nome)) {
      excluidos.push(nome);
      continue;
    }
    const v = versaoDoArquivo(nome);
    if (!v) continue;
    if (!aplicadas.has(v)) pendentes.push({ arquivo: nome, versao: v });
  }
  const semArquivo = arquivos.map(versaoDoArquivo).filter(Boolean);
  const conferidas = new Set(semArquivo);
  const divergentes = ledger.filter((v) => !conferidas.has(v));
  return { pendentes, divergentes, excluidos, ultimaAplicada: ledger.length ? ledger[ledger.length - 1] : null };
}

function parseArgs(argv) {
  const args = { migrationsDir: 'supabase/migrations' };
  for (let i = 0; i < argv.length; i += 1) {
    const k = argv[i];
    if (k === '--ledger') args.ledgerPath = argv[++i];
    else if (k === '--migrations') args.migrationsDir = argv[++i];
    else if (k === '--main-sha') args.mainSha = argv[++i];
    else if (k === '--output') args.outputPath = argv[++i];
    else throw new Error(`Argumento desconhecido: ${k}`);
  }
  for (const req of ['ledgerPath', 'mainSha', 'outputPath']) {
    if (!args[req]) throw new Error(`Argumento obrigatório ausente: ${req}`);
  }
  return args;
}

export async function runBanco(args) {
  const arquivos = (await readdir(args.migrationsDir)).filter((a) => a.endsWith('.sql'));
  // Ledger vazio não pode virar "tudo pendente" nem "nada pendente": é falha de
  // leitura, e o alarme tem de dizer "não verificado", nunca "em dia".
  const ledger = versionesDoLedger(await readFile(args.ledgerPath, 'utf8'));
  if (ledger.length === 0) throw new Error('ledger de produção vazio — verificação impossível (não verificado)');
  const r = avaliarBanco(arquivos, ledger);
  const atestacao = {
    schema_version: 1,
    etapa: 'E154',
    alvo: 'banco',
    main_sha: args.mainSha,
    checked_at: new Date().toISOString(),
    source: 'banco-parity.mjs (arquivos de supabase/migrations/ × ledger de produção)',
    versions_aplicadas: ledger.length,
    versions_locais: arquivos.length,
    ultima_aplicada: r.ultimaAplicada,
    pendentes: r.pendentes,
    divergentes: r.divergentes,
    excluidos: r.excluidos,
    verified: r.pendentes.length === 0,
  };
  await writeFile(args.outputPath, `${JSON.stringify(atestacao, null, 2)}\n`, 'utf8');
  return atestacao;
}

function invocadoDireto() {
  if (!process.argv[1]) return false;
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
}

if (invocadoDireto()) {
  runBanco(parseArgs(process.argv.slice(2)))
    .then((a) => {
      console.log(
        `Banco ${a.verified ? 'OK' : 'ATRASADO'}: ${a.versions_locais} arquivo(s), ${a.versions_aplicadas} aplicada(s), ` +
        `última ${a.ultima_aplicada ?? '-'}, ${a.pendentes.length} pendente(s), ${a.divergentes.length} divergente(s)`,
      );
      for (const p of a.pendentes) console.log(`::error::Migration não aplicada: ${p.arquivo} (versão ${p.versao})`);
      if (!a.verified) process.exitCode = 1;
    })
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    });
}