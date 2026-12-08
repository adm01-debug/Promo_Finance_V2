#!/usr/bin/env node
/**
 * Etapa 024 (docs/qa/04-PLANO.md) / ACH-DB-04 — gate de vocabulario de papeis.
 *
 * O enum `public.app_role` tem dois vocabularios convivendo: os rotulos em
 * ingles (`manager`, `operator`, `viewer`) e os canonicos em portugues
 * (`financeiro`, `operacional`, `visualizador`), alem de `admin` e `contador`.
 * Enquanto os dois existem, codigo novo pode nascer no vocabulario errado e
 * quebrar quando os rotulos antigos forem aposentados (etapa 022).
 *
 * Este gate impede a reincidencia. Ele NAO olha o passado:
 *   - `src/**` inteiro (o front nao tem historico de migration);
 *   - de `supabase/migrations/**`, apenas o que o PR ADICIONA.
 * Varrer todo o historico nasceria vermelho (13 migrations antigas citam os
 * rotulos, e o shim `20260712223143_stub-app-role-values.sql` acrescenta
 * `manager` ao enum de proposito) e um gate sempre vermelho deixa de ser lido.
 *
 * Uso:
 *   node scripts/ci/check-papel-vocabulario.mjs            # padrao: origin/main
 *   BASE=origin/main node scripts/ci/check-papel-vocabulario.mjs
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

/** Rotulos aposentados -> rotulo canonico decidido na etapa 016. */
export const APOSENTADOS = {
  manager: 'financeiro',
  operator: 'operacional',
  viewer: 'visualizador',
};

/** Arquivo gerado do schema real: espelha o enum e nao e codigo escrito a mao. */
const IGNORAR = new Set(['src/integrations/supabase/types.ts']);

/**
 * Migrations que citam o rotulo aposentado de proposito, para APOSENTA-LO: o
 * literal antigo entra como argumento de busca do replace. Um gate nao tem como
 * distinguir "escrevi 'manager' porque quero o rotulo" de "escrevi 'manager'
 * porque estou trocando o rotulo" sem interpretar SQL. Esta lista e fechada e
 * cresce so por PR: a migration nova que nao estiver aqui continua reprovando.
 */
const MIGRATIONS_DE_MIGRACAO = new Set([
  'supabase/migrations/20261210130000_policies_vocabulario_unico.sql',
  // Etapa 022: varre o rotulo para provar que sobrou zero antes do DROP.
  'supabase/migrations/20261214001000_aposenta_rotulos_app_role.sql',
]);

/**
 * Teste nao e codigo de produto: ele PRECISA escrever o rotulo aposentado para
 * simular o dado legado que ja esta no banco (`Usuarios.papelLegado.test.tsx`
 * faz exatamente isso). O gate protege o que roda em producao.
 */
// Agrupado para a alternancia nao dividir as ancoras ^ e $ entre os ramos.
const RE_TESTE = /^(?:(?:.*\/)?(?:__tests__|__mocks__)\/|.*\.(?:test|spec)\.[cm]?[jt]sx?$)/;

const ROTULOS = Object.keys(APOSENTADOS);
// Literal de string com o rotulo como valor inteiro: 'manager' / "manager" / `manager`.
// Nao casa `"admins"`, `'operational'` nem `managerX`, e nao casa a aparicao em
// texto solto (ex.: nome de policy em ingles, que so existe em migration antiga).
const RE_LITERAL = new RegExp(`(['"\`])(${ROTULOS.join('|')})\\1`, 'g');

function varrer(arquivos, ler) {
  const achados = [];
  for (const arquivo of arquivos) {
    let texto;
    try {
      texto = ler(arquivo);
    } catch {
      continue;
    }
    const linhas = texto.split(/\r?\n/);
    linhas.forEach((linha, i) => {
      // Linha de comentario puro nao e codigo: nao impede a aposentadoria.
      if (/^\s*(--|\/\/|\*|\/\*)/.test(linha)) return;
      for (const m of linha.matchAll(RE_LITERAL)) {
        achados.push({ arquivo, linha: i + 1, rotulo: m[2], trecho: linha.trim().slice(0, 160) });
      }
    });
  }
  return achados;
}

function listarSrc(dir = 'src') {
  if (!existsSync(dir)) return [];
  const saida = [];
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    const caminho = join(dir, entrada.name).replaceAll('\\', '/');
    if (entrada.isDirectory()) saida.push(...listarSrc(caminho));
    else if (
      /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entrada.name) &&
      !IGNORAR.has(caminho) &&
      !RE_TESTE.test(caminho)
    ) {
      saida.push(caminho);
    }
  }
  return saida;
}

function migrationsAdicionadas(base) {
  try {
    const out = execFileSync(
      'git',
      ['diff', '--name-only', '--diff-filter=A', `${base}...HEAD`, '--', 'supabase/migrations'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    return out
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  } catch {
    // Sem base comparavel (checkout raso, ref ausente): nao inventa achado.
    return [];
  }
}

export function relatorio(achados) {
  return achados.map(
    ({ arquivo, linha, rotulo, trecho }) =>
      `${arquivo}:${linha}: rotulo aposentado '${rotulo}' — use '${APOSENTADOS[rotulo]}'\n    ${trecho}`
  );
}

function main() {
  const base = process.env.BASE || 'origin/main';
  const arquivos = [
    ...listarSrc(),
    ...migrationsAdicionadas(base).filter(
      (f) => !MIGRATIONS_DE_MIGRACAO.has(f.replaceAll('\\', '/'))
    ),
  ];
  const achados = varrer(arquivos, (f) => readFileSync(f, 'utf8'));

  if (achados.length === 0) {
    console.log(`Papel fora do vocabulario: 0 ocorrencias em ${arquivos.length} arquivo(s).`);
    return 0;
  }
  for (const linha of relatorio(achados)) console.error(`::error::${linha.split('\n')[0]}`);
  console.error(
    `\n${achados.length} ocorrencia(s) de rotulo aposentado. Mapeamento (etapa 016): ` +
      ROTULOS.map((r) => `${r} -> ${APOSENTADOS[r]}`).join(', ')
  );
  return 1;
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('check-papel-vocabulario.mjs')
) {
  process.exitCode = main();
}
