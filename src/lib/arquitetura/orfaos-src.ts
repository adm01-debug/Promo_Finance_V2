/**
 * Detector de órfãos de `src/`: arquivo com `export` que nenhum caminho de
 * import alcança a partir dos pontos de entrada da aplicação.
 *
 * Existe por causa de um caso real: a PR #1101 ligou
 * `src/lib/conciliacao-tributaria.ts` no hook da conciliação e a PR #1206
 * reescreveu o mesmo hook sem o import. A CI ficou verde — nenhum gate olha
 * para alcançabilidade — e a tela perdeu a detecção de divergência por
 * operação sem ninguém perceber. O gate que consome este módulo
 * (`__tests__/orfaos-src.test.ts`) falha quando um arquivo vira órfão.
 *
 * Só `node:fs`/`node:path`: roda no Vitest sem rede e sem banco.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, extname, relative, sep } from 'node:path';

const EXTENSOES = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];

/** Arquivos que não são código de produção e não contam como consumidor. */
function ehTeste(caminhoRelativo: string): boolean {
  return (
    /(^|\/)__tests__\//.test(caminhoRelativo) ||
    /\.(test|spec)\.[tj]sx?$/.test(caminhoRelativo) ||
    /\.stories\.[tj]sx?$/.test(caminhoRelativo) ||
    caminhoRelativo.startsWith('src/test/')
  );
}

function percorrer(diretorio: string, acumulado: string[] = []): string[] {
  for (const entrada of readdirSync(diretorio, { withFileTypes: true })) {
    const caminho = join(diretorio, entrada.name);
    if (entrada.isDirectory()) percorrer(caminho, acumulado);
    else if (EXTENSOES.includes(extname(caminho))) acumulado.push(caminho);
  }
  return acumulado;
}

function ehArquivo(caminho: string): boolean {
  try {
    return statSync(caminho).isFile();
  } catch {
    return false;
  }
}

/** Resolve um especificador como o Vite resolve: alias `@/`, relativo, extensão implícita, `index`. */
function resolverEspecificador(
  especificador: string,
  importador: string,
  raiz: string
): string | null {
  const src = join(raiz, 'src');
  let base: string;
  if (especificador.startsWith('@/')) base = join(src, especificador.slice(2));
  else if (especificador.startsWith('./') || especificador.startsWith('../'))
    base = resolve(dirname(importador), especificador);
  else if (especificador.startsWith('/src/')) base = join(raiz, especificador.slice(1));
  else return null; // pacote externo

  base = base.split('?')[0] ?? base;
  const candidatos: string[] = [];
  if (EXTENSOES.includes(extname(base))) {
    candidatos.push(base, base.replace(/\.js$/, '.ts'), base.replace(/\.js$/, '.tsx'));
  }
  for (const ext of EXTENSOES) candidatos.push(base + ext);
  for (const ext of EXTENSOES) candidatos.push(join(base, 'index' + ext));
  return candidatos.find(ehArquivo) ?? null;
}

// `from '...'`, `import('...')`, `import '...'` (só efeito colateral), `require('...')`.
const ESPECIFICADORES =
  /\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s*['"]([^'"]+)['"]|\brequire\(\s*['"]([^'"]+)['"]\s*\)/gm;

function dependencias(arquivo: string, raiz: string, cache: Map<string, string[]>): string[] {
  const emCache = cache.get(arquivo);
  if (emCache) return emCache;
  let texto: string;
  try {
    texto = readFileSync(arquivo, 'utf8');
  } catch {
    return [];
  }
  const resolvidas: string[] = [];
  ESPECIFICADORES.lastIndex = 0;
  let achado: RegExpExecArray | null;
  while ((achado = ESPECIFICADORES.exec(texto)) !== null) {
    const especificador = achado[1] ?? achado[2] ?? achado[3] ?? achado[4];
    if (!especificador) continue;
    const alvo = resolverEspecificador(especificador, arquivo, raiz);
    if (alvo) resolvidas.push(alvo);
  }
  cache.set(arquivo, resolvidas);
  return resolvidas;
}

/** `src/main.tsx`, `src/App.tsx`, `src/i18n.ts` e os `src/*` citados em `index.html`. */
export function pontosDeEntrada(raiz: string): string[] {
  const src = join(raiz, 'src');
  const entradas = [join(src, 'main.tsx'), join(src, 'App.tsx'), join(src, 'i18n.ts')].filter(
    ehArquivo
  );
  try {
    const html = readFileSync(join(raiz, 'index.html'), 'utf8');
    for (const achado of html.matchAll(/src=["']([^"']+)["']/g)) {
      const caminho = achado[1];
      if (caminho?.startsWith('/src/')) {
        const absoluto = join(raiz, caminho.slice(1));
        if (ehArquivo(absoluto)) entradas.push(absoluto);
      }
    }
  } catch {
    /* sem index.html: as entradas acima bastam */
  }
  return [...new Set(entradas)];
}

export interface ResultadoOrfaos {
  /** Arquivos de produção de `src/` (fora de teste/story). */
  totalProducao: number;
  /** Alcançáveis a partir das entradas. */
  totalAlcancaveis: number;
  /** Caminhos relativos à raiz, com `/`, em ordem. */
  orfaos: string[];
}

export function listarOrfaos(raiz: string): ResultadoOrfaos {
  const todos = percorrer(join(raiz, 'src'));
  const paraRelativo = (caminho: string) => relative(raiz, caminho).split(sep).join('/');
  const producao = todos.filter((arquivo) => !ehTeste(paraRelativo(arquivo)));

  const cache = new Map<string, string[]>();
  const alcancaveis = new Set<string>();
  const pilha = pontosDeEntrada(raiz);
  while (pilha.length > 0) {
    const arquivo = pilha.pop();
    if (!arquivo || alcancaveis.has(arquivo)) continue;
    alcancaveis.add(arquivo);
    for (const dependencia of dependencias(arquivo, raiz, cache)) {
      if (!alcancaveis.has(dependencia)) pilha.push(dependencia);
    }
  }

  const temExport = (arquivo: string) => /(^|\n)\s*export[\s{]/.test(readFileSync(arquivo, 'utf8'));
  const orfaos = producao
    .filter((arquivo) => !alcancaveis.has(arquivo) && temExport(arquivo))
    .map(paraRelativo)
    .sort((a, b) => a.localeCompare(b));

  return {
    totalProducao: producao.length,
    totalAlcancaveis: [...alcancaveis].filter((a) => !ehTeste(paraRelativo(a))).length,
    orfaos,
  };
}
