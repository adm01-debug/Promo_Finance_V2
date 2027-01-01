#!/usr/bin/env node
// Etapa E154: alarme de publicação das edge functions.
//
// Responde a duas perguntas que só a produção sabe responder, e só lê:
//   1. Toda função com index.ts na main está publicada no canônico? (inventário remoto)
//   2. A função em produção foi publicada DEPOIS do último commit que mexeu nela ou
//      em supabase/functions/_shared? (data de criação remota × data do commit)
//
// Entrada (tudo arquivo JSON, nenhuma produção sai deste processo):
//   --expected <functions-list.json>  {"functions":[{"name":"...","last_commit":{iso,dia,sha}}]}
//   --remote <remote-list.json>       saída de `supabase functions list --output json`
//   --main-sha <sha>                  commit da main conferido
//   --output <saida.json>             atestação (mesmo formato do verify-remote.mjs)
//
// Degradação controlada: falha de transporte/API não vira ::error:: — o alarme
// avisa e não derruba nada. Só ausência real de função ou função velha falha.
import { readFile, writeFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CANONICAL_PROJECT = 'bwwbeyolnnzppeuhgkcd';

function parseArgs(argv) {
  const args = { scope: 'all' };
  for (let i = 0; i < argv.length; i += 1) {
    const k = argv[i];
    if (k === '--expected') args.expectedPath = argv[++i];
    else if (k === '--remote') args.remotePath = argv[++i];
    else if (k === '--main-sha') args.mainSha = argv[++i];
    else if (k === '--output') args.outputPath = argv[++i];
    else if (k === '--project-ref') args.projectRef = argv[++i];
    else throw new Error(`Argumento desconhecido: ${k}`);
  }
  for (const req of ['expectedPath', 'remotePath', 'mainSha', 'outputPath']) {
    if (!args[req]) throw new Error(`Argumento obrigatório ausente: ${req}`);
  }
  if (args.projectRef && args.projectRef !== CANONICAL_PROJECT) {
    throw new Error('Apenas o projeto canônico é aceito');
  }
  return args;
}

function nomeDe(entrada) {
  if (typeof entrada === 'string') return entrada;
  if (!entrada || typeof entrada !== 'object') return null;
  return entrada.slug ?? entrada.name ?? entrada.Name ?? null;
}

// `supabase functions list` devolve array ou { functions: [...] }; status vem em
// `status` (ACTIVE/DEPLOYED) e, em versões antigas do CLI, sem status nenhum.
export function lerRemotas(dado) {
  const lista = Array.isArray(dado) ? dado : (dado && Array.isArray(dado.functions) ? dado.functions : null);
  if (!lista) throw new Error('inventário remoto inválido: esperado array ou { functions: [...] }');
  return lista
    .map((f) => {
      const nome = nomeDe(f);
      if (!nome) return null;
      const status = typeof f === 'object' && f ? (f.status ?? f.Status ?? '') : '';
      const criadaEm = typeof f === 'object' && f ? (f.created_at ?? f.updated_at ?? null) : null;
      return { nome, status: String(status).toUpperCase(), criadaEm };
    })
    .filter(Boolean);
}

export function lerEsperadas(dado) {
  if (!dado || !Array.isArray(dado.functions)) {
    throw new Error('lista esperada inválida: esperado { "functions": [...] }');
  }
  return dado.functions.map((f) => {
    const nome = nomeDe(f);
    if (!nome) throw new Error('lista esperada tem função sem nome');
    const iso = f.last_commit?.iso ?? null;
    return {
      nome,
      lastCommitIso: iso,
      lastCommitDia: f.last_commit?.dia ?? (iso ? String(iso).slice(0, 10) : null),
      lastCommitSha: f.last_commit?.sha ?? null,
    };
  });
}

function diaDe(isoOuData) {
  if (!isoOuData) return null;
  const s = String(isoOuData);
  const m = s.match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : null;
}

// Compara por DIA (o inventário remoto dá `created_at` com hora UTC; o commit dá
// a data local do autor). Função cujo último commit é posterior ao dia da última
// publicação está "velha" — foi alterada na main e a produção não recebeu.
export function avaliarParidade(esperadas, remotas) {
  const mapa = new Map();
  for (const r of remotas) if (!mapa.has(r.nome)) mapa.set(r.nome, r);
  const ausentes = [];
  const velhas = [];
  const semComparacao = [];
  for (const e of esperadas) {
    const r = mapa.get(e.nome);
    if (!r) {
      ausentes.push({ fn: e.nome, motivo: 'não publicada no canônico' });
      continue;
    }
    if (r.status && r.status !== 'ACTIVE' && r.status !== 'DEPLOYED') {
      ausentes.push({ fn: e.nome, motivo: `status remoto ${r.status}` });
      continue;
    }
    const diaRemoto = diaDe(r.criadaEm);
    if (!diaRemoto || !e.lastCommitDia) {
      semComparacao.push({ fn: e.nome, motivo: !diaRemoto ? 'sem created_at no remoto' : 'sem data de commit local' });
      continue;
    }
    if (e.lastCommitDia > diaRemoto) {
      velhas.push({ fn: e.nome, publicado: diaRemoto, ultimo_commit: e.lastCommitDia, sha: e.lastCommitSha });
    }
  }
  const sobrando = [...mapa.values()].map((r) => r.nome).filter((n) => !esperadas.some((e) => e.nome === n)).sort();
  return { ausentes, velhas, semComparacao, sobrando };
}

export async function runParidade(args) {
  const esperadas = lerEsperadas(JSON.parse(await readFile(args.expectedPath, 'utf8')));
  const remotas = lerRemotas(JSON.parse(await readFile(args.remotePath, 'utf8')));
  const r = avaliarParidade(esperadas, remotas);
  const ok = r.ausentes.length === 0 && r.velhas.length === 0;
  const atestacao = {
    schema_version: 1,
    etapa: 'E154',
    project_ref: CANONICAL_PROJECT,
    main_sha: args.mainSha,
    checked_at: new Date().toISOString(),
    source: 'publicacao-parity.mjs (inventário remoto × último commit local por função)',
    expected_count: esperadas.length,
    remote_count: remotas.length,
    ausentes: r.ausentes,
    desatualizadas: r.velhas,
    sem_comparacao: r.semComparacao,
    remotas_sem_arquivo_local: r.sobrando,
    verified: ok,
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
  runParidade(parseArgs(process.argv.slice(2)))
    .then((a) => {
      console.log(
        `Publicação ${a.verified ? 'OK' : 'FALHOU'}: ${a.expected_count} na main, ${a.remote_count} no remoto, ` +
        `${a.ausentes.length} ausente(s), ${a.desatualizadas.length} desatualizada(s), ${a.sem_comparacao.length} sem comparação`,
      );
      if (a.ausentes.length) console.log(`::error::Ausentes: ${a.ausentes.map((x) => `${x.fn} (${x.motivo})`).join(', ')}`);
      if (a.desatualizadas.length) console.log(`::error::Desatualizadas: ${a.desatualizadas.map((x) => `${x.fn} (commit ${x.ultimo_commit} > publicado ${x.publicado})`).join(', ')}`);
      if (!a.verified) process.exitCode = 1;
    })
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    });
}