#!/usr/bin/env node

/**
 * Gate estático do drift de índice (etapa 142).
 *
 * Lê supabase/migrations/ e reprova quando uma migration declara índice de FK
 * em tabela financeira que não existe no banco medido e que
 * scripts/security/index-drift.mjs não explica (APELIDOS / INALCANCAVEIS /
 * AUSENCIAS_CONHECIDAS).
 *
 * O banco medido fica versionado em index-drift-medido.json (pg_indexes das
 * quatro tabelas financeiras em produção, 2026-12-05). O SQL equivalente que
 * remede contra o banco vivo é scripts/integrity/18_drift_indices.sql.
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { declaracoesFinanceirasNaoExplicadas } from "./index-drift.mjs";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const MIGRATIONS = join(raiz, "supabase/migrations");
const MEDIDO = join(raiz, "scripts/security/index-drift-medido.json");

export function lerMigrations(dir = MIGRATIONS) {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((arquivo) => ({ arquivo, sql: readFileSync(join(dir, arquivo), "utf8") }));
}

export function lerBancoMedido(arquivo = MEDIDO) {
  return JSON.parse(readFileSync(arquivo, "utf8")).indices;
}

export function avaliarDeclaracoes(migrations, existentes) {
  const violacoes = [];
  for (const { arquivo, sql } of migrations) {
    for (const nome of declaracoesFinanceirasNaoExplicadas(sql, existentes)) {
      violacoes.push({ arquivo, indice: nome });
    }
  }
  return violacoes;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const violacoes = avaliarDeclaracoes(lerMigrations(), lerBancoMedido());
  if (violacoes.length === 0) {
    console.log("index-drift: ok — nenhuma declaração de índice de FK financeiro sem explicação");
    process.exit(0);
  }
  for (const v of violacoes) {
    console.error(`index-drift: fail\t${v.arquivo}\t${v.indice}`);
  }
  console.error(
    "Declare o índice em scripts/security/index-drift.mjs (APELIDOS/INALCANCAVEIS/AUSENCIAS_CONHECIDAS).",
  );
  process.exit(1);
}
