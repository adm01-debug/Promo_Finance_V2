#!/usr/bin/env node
// Regenera a allowlist ALLOWED_INLINE_TENANT_POLICIES do gate canonico.
//
// Mede no catalogo as policies que ainda escrevem o pertencimento inline e
// procura o texto de cada policy nas migrations locais para preencher `origem`.
// Usado quando a lista encolhe (etapa migrou tabelas) ou quando uma policy muda
// de migration. Nao aplica nada: imprime as linhas prontas para colar.
//
// Uso:
//   SUPABASE_ACCESS_TOKEN=... SUPABASE_PROJECT_REF=bwwbeyolnnzppeuhgkcd \
//     node scripts/security/listar-dialetos-inline.mjs

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { dialetosInlinePertenenca, queryReadOnlyCatalog, readEnv } from "./test-canonical-db-gates.mjs";

const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");
const BLOB_BASE = "https://github.com/adm01-debug/Promo_Finance_V2/blob/main/supabase/migrations";

const SQL = `
  SELECT
    tablename,
    policyname,
    cmd,
    COALESCE(qual, '') AS qual,
    COALESCE(with_check, '') AS with_check
  FROM pg_catalog.pg_policies
  WHERE schemaname = 'public'
    AND (
      COALESCE(qual, '') || COALESCE(with_check, '') ILIKE '%FROM user_empresas%'
      OR COALESCE(qual, '') || COALESCE(with_check, '') ~* 'profiles.{0,40}empresa_id'
    )
  ORDER BY tablename, policyname;
`;

const DIALETO_INLINE = /fromuser_empresas|empresa_idfromprofiles/;

function normalizar(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/"/g, "")
    .replace(/\s+/g, "");
}

async function carregarMigrations() {
  const arquivos = (await readdir(MIGRATIONS_DIR)).filter((nome) => nome.endsWith(".sql")).sort();
  return Promise.all(
    arquivos.map(async (nome) => ({ nome, texto: normalizar(await readFile(path.join(MIGRATIONS_DIR, nome), "utf8")) })),
  );
}

// A clausula entre `CREATE POLICY` e `ON <tabela>` costuma ser so o nome da
// policy, mas parte das migrations cola os atributos nela
// (`CREATE POLICY Empresa-based access ON public.x AS PERMISSIVE FOR ALL TO
// authenticated USING ...`). Os atributos sao cortados para que atributo colado
// nunca vire parte do nome.
const ATRIBUTOS_POLICY = [
  "aspermissive",
  "asrestrictive",
  "forall",
  "forselect",
  "forinsert",
  "forupdate",
  "fordelete",
  "toauthenticated",
  "toanon",
  "topublic",
  "toselect",
  "toinsert",
  "toupdate",
  "todelete",
  "toall",
  "to",
  "using",
  "withcheck",
  "for",
];

// Vale a ULTIMA migration que cria a policy, e so quando essa criacao escreve o
// predicado inline ? e o texto que o catalogo reflete hoje.
function origensPorPolicy(migrations) {
  const origens = new Map();
  const cabecalhoPolicy = /^createpolicy(.+?)on(.+?)(aspermissive|asrestrictive|forall|forselect|forinsert|forupdate|fordelete|for|to|using|withcheck)/;

  for (const migration of migrations) {
    let posicao = migration.texto.indexOf("createpolicy");
    while (posicao !== -1) {
      const trecho = migration.texto.slice(posicao, posicao + 1600);
      const cabecalho = cabecalhoPolicy.exec(trecho);
      if (cabecalho) {
        const corpo = trecho.slice(cabecalho[0].length);
        origens.set(`${cabecalho[2]}|${cabecalho[1]}`, { migration: migration.nome, inline: DIALETO_INLINE.test(corpo) });
      }
      posicao = migration.texto.indexOf("createpolicy", posicao + 1);
    }
  }

  return origens;
}

export async function listarDialetosInline({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const { accessToken, projectRef } = readEnv(env);
  const rows = await queryReadOnlyCatalog({
    fetchImpl,
    accessToken,
    projectRef,
    queryName: "inline-tenant-policies",
    sql: SQL,
  });
  const origens = origensPorPolicy(await carregarMigrations());

  return rows
    .map((row) => ({
      tableName: String(row.tablename),
      policyName: String(row.policyname),
      dialetos: dialetosInlinePertenenca(row),
      origem: `${BLOB_BASE}/${origemDa(origens, row)}`,
    }))
    .filter((entry) => entry.dialetos.length > 0);
}

function origemDa(origens, row) {
  const entrada = origens.get(`${normalizar(row.tablename)}|${normalizar(row.policyname)}`);
  return entrada?.inline ? entrada.migration : "(migration nao encontrada)";
}

function linhaAllowlist(entry) {
  const dialetos = entry.dialetos.map((dialeto) => JSON.stringify(dialeto)).join(", ");
  return `  allowInlineTenant(${JSON.stringify(entry.tableName)}, ${JSON.stringify(entry.policyName)}, [${dialetos}], ${JSON.stringify(entry.origem)}),`;
}

async function main() {
  const entries = await listarDialetosInline();

  for (const entry of entries) {
    console.log(linhaAllowlist(entry));
  }
  console.log(`\n${entries.length} policies com pertencimento inline.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
