#!/usr/bin/env node
// Etapa 169: uma mutation que invalida uma chave-raiz sem nenhum leitor nunca
// atualiza a tela — o usuário salva e continua vendo o dado anterior. Este
// verificador usa o AST (TS compiler API) para achar chamadas de
// invalidateQueries/refetchQueries cuja raiz não aparece em nenhum queryKey de
// leitura. Análise por AST evita os falsos positivos de regex (chave em
// variável, generic <T>, prefixo em comentário).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const RAIZ = process.argv[2] ?? 'src';

/** Chaves sem leitor por useQuery; motivo obrigatório. */
export const EXCECOES = {
  'promo-finance': 'fábrica de queryKeys; as raízes filhas têm leitor próprio',
};

// `src/vendor/` fica de fora: é cópia selada de outro repositório
// (`.promo-tarefas.lock`, conferida por `scripts/check-promo-tarefas.mjs`). As
// chaves de lá são montadas por função (`avisosKey(...)`), que este verificador
// não resolve, e a cópia não pode ser editada aqui para satisfazê-lo.
export const IGNORAR = [
  /__tests__[\\/]/,
  /\.(test|spec)\.tsx?$/,
  /[\\/]node_modules[\\/]/,
  /(^|[\\/])src[\\/]vendor[\\/]/,
];
const INVALIDA = new Set(['invalidateQueries', 'refetchQueries', 'resetQueries']);
const LE = new Set(['useQuery', 'useInfiniteQuery', 'useQueries', 'useSuspenseQuery']);

function varrer(dir, out = []) {
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (IGNORAR.some((r) => r.test(caminho))) continue;
    const st = statSync(caminho);
    if (st.isDirectory()) varrer(caminho, out);
    else if (/\.tsx?$/.test(nome)) out.push(caminho);
  }
  return out;
}

/** Primeira string de um literal de array, tolerando `as const` e spread. */
function raizDeLiteral(expr, source) {
  if (!expr) return null;
  let e = expr;
  while (e && ts.isAsExpression?.(e)) e = e.expression;
  while (e && ts.isParenthesizedExpression(e)) e = e.expression;
  if (e && ts.isArrayLiteralExpression(e)) {
    const [primeiro] = e.elements;
    if (primeiro && ts.isStringLiteralLike(primeiro)) return primeiro.text;
    // `[...ALERTAS_KEY, empresaId]`: o primeiro item é um spread de constante.
    if (primeiro && ts.isSpreadElement(primeiro) && ts.isIdentifier(primeiro.expression)) {
      return { ref: primeiro.expression.text };
    }
  }
  if (e && ts.isStringLiteralLike(e)) return e.text;
  // Chave montada por helper (`all()`, `list(x)`): usa o nome da raiz do arquivo
  // só se for literal; caso contrário não conclui nada.
  void source;
  return null;
}

/** Valor de `queryKey` ou `['x']` passado a uma chamada. */
function chaveDaChamada(call, locais = new Map()) {
  const arg = call.arguments[0];
  if (!arg || !ts.isObjectLiteralExpression(arg)) return raizDeLiteral(arg, null);
  for (const prop of arg.properties) {
    if (
      ts.isPropertyAssignment(prop) &&
      ts.isIdentifier(prop.name) &&
      prop.name.text === 'queryKey'
    ) {
      const r = raizDeLiteral(prop.initializer, null) ?? porAtalho(prop.initializer, locais);
      if (typeof r === 'string') return r;
      return r && r.ref ? (locais.get(r.ref) ?? null) : null;
    }
    // Atalho `{ queryKey, queryFn }` — a chave está na variável de mesmo nome.
    if (ts.isShorthandPropertyAssignment(prop) && prop.name.text === 'queryKey') {
      return porAtalho(prop.name, locais);
    }
  }
  return null;
}

/**
 * `const queryKey = ['x', ...]` referenciada direto, por atalho ou por
 * `[...CONST, x]`. Aceita string (raiz) ou {ref} (nome a resolver fora).
 */
function porAtalho(expr, locais) {
  let e = expr;
  while (e && ts.isAsExpression?.(e)) e = e.expression;
  if (!e) return null;
  if (ts.isIdentifier(e)) return locais.get(e.text) ?? null;
  const r = raizDeLiteral(e, null);
  return typeof r === 'string' ? r : ((r && locais.get(r.ref)) ?? null);
}

/** Constantes de chave exportadas (`export const ALERTAS_KEY = ['alertas']`). */
function constantesDeChave(arquivos, ler) {
  const mapa = new Map();
  for (const arquivo of arquivos) {
    const fonte = ler(arquivo);
    for (const m of fonte.matchAll(
      /(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*=\s*\[\s*'([a-z0-9-]+)'/g
    )) {
      mapa.set(m[1], m[2]);
    }
  }
  return mapa;
}

export function analisar(arquivos, ler = (p) => readFileSync(p, 'utf8')) {
  const leitores = new Set();
  const invalidadores = new Map();
  const globais = constantesDeChave(arquivos, ler);
  for (const arquivo of arquivos) {
    const fonte = ler(arquivo);
    const sf = ts.createSourceFile(arquivo, fonte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    // Chaves nomeadas no arquivo: `const chave = ['x', ...]` / `const queryKey = ...`
    // e constantes exportadas (ex.: ALERTAS_KEY em useAlertas). Constante de
    // chave é, por definição, chave viva: quem a declara só a usa para ler.
    const chavesLocais = new Map();
    const colherLocais = (no) => {
      if (ts.isVariableDeclaration(no) && ts.isIdentifier(no.name) && no.initializer) {
        const raiz = raizDeLiteral(no.initializer, fonte);
        if (raiz) chavesLocais.set(no.name.text, raiz);
      }
      ts.forEachChild(no, colherLocais);
    };
    colherLocais(sf);
    for (const [nome, raiz] of globais) if (!chavesLocais.has(nome)) chavesLocais.set(nome, raiz);

    const visitar = (no) => {
      if (ts.isCallExpression(no)) {
        const nome = ts.isIdentifier(no.expression) ? no.expression.text : null;
        const metodo = ts.isPropertyAccessExpression(no.expression)
          ? no.expression.name.text
          : null;
        const fn = nome ?? metodo;
        if (nome && LE.has(nome)) {
          const raiz = chaveDaChamada(no, chavesLocais);
          if (raiz) leitores.add(raiz);
        }
        if (metodo && INVALIDA.has(metodo)) {
          const raiz = chaveDaChamada(no, chavesLocais);
          if (raiz) {
            if (!invalidadores.has(raiz)) invalidadores.set(raiz, []);
            invalidadores.get(raiz).push(arquivo);
          }
        }
        // setQueryData(['x'], ...) pressupõe leitor.
        if (metodo === 'setQueryData') {
          const raiz = raizDeLiteral(no.arguments[0], fonte);
          if (raiz) leitores.add(raiz);
        }
        void fn;
      }
      ts.forEachChild(no, visitar);
    };
    visitar(sf);
    // Chaves declaradas em fábrica central (query-keys.ts) contam como
    // leitoras: são consumidas como `queryKey: chaves.x.list(...)`.
    if (/query-keys\.ts$/.test(arquivo)) {
      for (const m of fonte.matchAll(/all:\s*\(\)\s*=>\s*\[([^\]]*)\]/g)) {
        const raiz = /^\s*'([a-z0-9-]+)'/.exec(m[1]);
        if (raiz) leitores.add(raiz[1]);
      }
    }
  }
  // Toda constante de chave declarada (ALERTAS_KEY, COBRANCAS_CONTA_RECEBER)
  // pressupõe leitor: ela nasce dentro do arquivo que consulta.
  for (const raiz of globais.values()) leitores.add(raiz);
  return { leitores, invalidadores };
}

export function orfas({ leitores, invalidadores }, excecoes = EXCECOES) {
  const achados = [];
  for (const [raiz, arquivos] of invalidadores) {
    if (leitores.has(raiz) || Object.hasOwn(excecoes, raiz)) continue;
    achados.push({ raiz, arquivos: [...new Set(arquivos)] });
  }
  return achados;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))) {
  const arquivos = varrer(RAIZ);
  const achados = orfas(analisar(arquivos));
  if (achados.length === 0) {
    console.log(`OK: nenhuma chave invalidada sem leitor (${arquivos.length} arquivos).`);
    process.exit(0);
  }
  console.error('Chaves invalidadas sem nenhum leitor (a tela não atualiza):');
  for (const { raiz, arquivos: onde } of achados) {
    console.error(`  - ${raiz}: ${onde.map((f) => relative('.', f)).join(', ')}`);
  }
  process.exit(1);
}
