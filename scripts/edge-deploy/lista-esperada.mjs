// Etapa E154: monta a lista esperada ({"functions":[{name,last_commit:{iso,dia,sha}}]})
// a partir da árvore do repositório. O "último commit da função" é o mais recente
// entre os commits que tocaram a pasta da função e os que tocaram
// supabase/functions/_shared — toda função importa de _shared, então um commit só
// em _shared também a deixa desatualizada em produção.
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const FUNCTIONS_DIR = 'supabase/functions';
export const SHARED_DIR = `${FUNCTIONS_DIR}/_shared`;

// Só pasta com entrypoint vira edge function implantável. `_shared` e demais pastas
// com prefixo "_" são biblioteca, não função.
export function funcoesLocais(raiz) {
  const base = resolve(raiz, FUNCTIONS_DIR);
  return readdirSync(base)
    .filter((nome) => !nome.startsWith('_') && !nome.startsWith('.'))
    .filter((nome) => {
      try {
        return statSync(join(base, nome, 'index.ts')).isFile();
      } catch {
        return false;
      }
    })
    .sort();
}

export function parseArgs(argv) {
  const args = { repo: process.cwd(), rev: 'HEAD' };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--repo') args.repo = argv[++i];
    else if (argv[i] === '--rev') args.rev = argv[++i];
    else if (argv[i] === '--output') args.output = argv[++i];
    else throw new Error(`Argumento desconhecido: ${argv[i]}`);
  }
  if (!args.output) throw new Error('--output obrigatório');
  return args;
}

// Último commit que tocou um caminho, no formato do git log com ISO.
export function ultimoCommit(caminho, { repo = process.cwd(), rev = 'HEAD' } = {}) {
  const saida = execFileSync(
    'git',
    ['-C', repo, 'log', '-1', rev, '--format=%H%x1f%aI', '--', caminho],
    { encoding: 'utf8' },
  ).trim();
  if (!saida) return { sha: null, iso: null, dia: null };
  const [sha, iso] = saida.split('\x1f');
  return { sha, iso, dia: iso ? iso.slice(0, 10) : null };
}

// Fica com o commit MAIS RECENTE entre a pasta da função e `_shared`.
export function commitMaisRecente(commits) {
  let melhor = { sha: null, iso: null, dia: null };
  for (const c of commits) {
    if (!c || !c.iso) continue;
    if (!melhor.iso || c.iso > melhor.iso) melhor = c;
  }
  return melhor;
}

export function montarLista(nomes, consultaCommit) {
  const shared = consultaCommit(SHARED_DIR);
  return {
    functions: nomes.map((nome) => ({
      name: nome,
      last_commit: commitMaisRecente([consultaCommit(`${FUNCTIONS_DIR}/${nome}`), shared]),
    })),
  };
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
  const args = parseArgs(process.argv.slice(2));
  const nomes = funcoesLocais(args.repo);
  const lista = montarLista(nomes, (caminho) => ultimoCommit(caminho, { repo: args.repo, rev: args.rev }));
  writeFileSync(args.output, `${JSON.stringify(lista, null, 2)}\n`, 'utf8');
  console.log(`Lista esperada: ${nomes.length} função(ões) com index.ts em ${args.rev} -> ${args.output}`);
}