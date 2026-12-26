#!/usr/bin/env node
/**
 * Gate estático (etapa 146): DDL silenciado em migration NOVA.
 *
 * `CREATE INDEX` dentro de `DO $$ IF ... THEN ... END $$` e
 * `BEGIN ... EXCEPTION WHEN undefined_* THEN NULL; END` em volta de DDL foram a
 * causa raiz do ACH-INT-03: a falha não derruba a migration, a versão é
 * registrada em schema_migrations e o objeto nunca existe. Foi assim que se
 * perdeu a migration 20260508200043 inteira e 6 índices dos
 * 20261117204500_indices_financeiros_ausentes.sql, e também os índices das etapas
 * 144 e 145 deste plano.
 *
 * A regra vale só para arquivo ADICIONADO pelo PR: as 66 migrations que já usam o
 * padrão são história aplicada e não podem ser reescritas (o replay mudaria, o
 * banco não). `DO $$` em si continua permitido — suspender trigger dentro dele é
 * legítimo (20261117232000_indices_anti_duplicata_contas.sql faz isso).
 */

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const DIR_MIGRATIONS = "supabase/migrations";

/**
 * Modelos SQL do kit promo-tarefas, copiados pelo vendor-sync e travados por hash
 * em `.promo-tarefas.lock` (`scripts/check-promo-tarefas.mjs` reprova edição local).
 * São escritos para reaplicação: usam `DO $$ IF NOT EXISTS ... THEN ALTER TABLE` e
 * `EXCEPTION ... THEN NULL` de propósito, e a suíte de banco do kit cobre isso.
 * A migration de adoção leva o modelo como CÓPIA LITERAL; só esse trecho, byte a
 * byte igual ao arquivo travado, fica fora da regra. Tudo o que o Finance escreve
 * em volta continua valendo.
 */
export const DIR_MODELOS_KIT = "supabase/promo-tarefas";

/** Conteúdo dos modelos do kit presentes no repositório. */
export function lerModelosDoKit({ dir = DIR_MODELOS_KIT, ler = (a) => readFileSync(a, "utf8") } = {}) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((nome) => nome.endsWith(".sql"))
    .sort()
    .map((nome) => String(ler(`${dir}/${nome}`)).replace(/\r\n/g, "\n"))
    .filter((texto) => texto.trim().length > 0);
}

/**
 * Tira da migration cada cópia literal e inteira de um modelo do kit.
 * @param {string} sql
 * @param {string[]} modelos
 */
export function semCopiaLiteralDoKit(sql, modelos = []) {
  let texto = String(sql).replace(/\r\n/g, "\n");
  for (const modelo of modelos) {
    if (modelo) texto = texto.split(modelo).join("\n-- [copia literal de modelo do kit]\n");
  }
  return texto;
}

/** DDL que, quando silenciado, faz a migration "passar" sem criar nada. */
export const DDL_SILENCIAVEL = Object.freeze([
  "CREATE\\s+INDEX",
  "CREATE\\s+UNIQUE\\s+INDEX",
  "ALTER\\s+TABLE\\s+\\S+\\s+ADD\\s+COLUMN",
  "CREATE\\s+POLICY",
  "CREATE\\s+TRIGGER",
  "ALTER\\s+TABLE\\s+\\S+\\s+ADD\\s+CONSTRAINT",
]);

const RE_DDL = new RegExp(`\\b(${DDL_SILENCIAVEL.join("|")})\\b`, "i");

/** `EXCEPTION WHEN <qualquer coisa> ... THEN NULL` engole a falha do DDL. */
const RE_EXCEPTION_NULL = /EXCEPTION\s+WHEN[\s\S]{0,200}?THEN\s+NULL\s*;/i;

/** `IF EXISTS (...) THEN` / `IF NOT EXISTS (...) THEN` dentro de DO guardando DDL. */
const RE_GUARDA_IF = /BEGIN\s+IF\s+(?:NOT\s+)?EXISTS\s*\([\s\S]{0,400}?THEN\s+[\s\S]{0,400}?END\s+IF\s*;/i;

function linhaDe(sql, indice) {
  return sql.slice(0, indice).split("\n").length;
}

/**
 * Motivos pelos quais uma migration conta como DDL silenciado. Lista vazia = ok.
 * @param {string} sql conteúdo do arquivo
 * @returns {{motivo: string, linha: number}[]}
 */
export function motivosDdlSilenciado(sql) {
  const texto = String(sql).replace(/\r\n/g, "\n");
  const achados = [];

  const excecao = RE_EXCEPTION_NULL.exec(texto);
  if (excecao && RE_DDL.test(texto.slice(0, excecao.index))) {
    achados.push({
      motivo: "EXCEPTION ... THEN NULL em volta de DDL",
      linha: linhaDe(texto, excecao.index),
    });
  }

  const guarda = RE_GUARDA_IF.exec(texto);
  if (guarda && RE_DDL.test(guarda[0])) {
    achados.push({
      motivo: "DDL dentro de DO $$ IF EXISTS (...) THEN",
      linha: linhaDe(texto, guarda.index),
    });
  }

  return achados;
}

/**
 * Migrations que o PR adiciona em relação à base.
 * @param {{run?: (args: string[]) => string}} [opcoes]
 */
export function migrationsAdicionadasNoPr({ run = runGit, base = "origin/main" } = {}) {
  let saida;
  try {
    saida = run(["diff", "--name-only", "--diff-filter=A", `${base}...HEAD`, "--", DIR_MIGRATIONS]);
  } catch {
    return [];
  }
  return saida
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith(`${DIR_MIGRATIONS}/`) && l.endsWith(".sql"));
}

export function runGit(args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

/**
 * @param {string[]} arquivos caminhos relativos
 * @param {{ler?: (arquivo: string) => string}} [opcoes]
 */
export function avaliarMigrations(arquivos, { ler = (a) => readFileSync(a, "utf8"), modelosKit = [] } = {}) {
  const violacoes = [];
  for (const arquivo of arquivos) {
    for (const achado of motivosDdlSilenciado(semCopiaLiteralDoKit(ler(arquivo), modelosKit))) {
      violacoes.push({ arquivo, ...achado });
    }
  }
  return violacoes;
}

function executadoDiretamente() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (executadoDiretamente()) {
  const base = process.env.MIGRATIONS_BASE ?? "origin/main";
  let arquivos;
  try {
    arquivos = migrationsAdicionadasNoPr({ base });
  } catch (erro) {
    console.error(`::error::Não foi possível comparar com ${base}: ${erro.message}`);
    process.exit(1);
  }
  const violacoes = avaliarMigrations(arquivos, { modelosKit: lerModelosDoKit() });
  for (const v of violacoes) {
    console.error(
      `::error file=${v.arquivo}::${v.motivo}. Escreva o DDL nu, sem DO/IF e sem EXCEPTION: veja supabase/migrations/20261117204500_indices_financeiros_ausentes.sql.`,
    );
  }
  if (violacoes.length > 0) {
    console.error(`ddl-silenciado: fail — ${violacoes.length} achado(s) em ${arquivos.length} migration(s) nova(s)`);
    process.exit(1);
  }
  console.log(`ddl-silenciado: ok — ${arquivos.length} migration(s) nova(s) sem DDL silenciado`);
}
