#!/usr/bin/env node

// Uso: node scripts/security/test-functions-deploy-opcoes.mjs
// Exit 0 = o dropdown de "Deploy controlado de Edge Function" cobre exatamente
// as funções implantáveis; 1 = lista fora de sincronia.
//
// Por que existe: o `workflow_dispatch` de functions-deploy.yml tem uma lista
// fixa ("Função previamente aprovada para implantação no canônico"). Ela é
// editada à mão e ficou 12 funções atrás do repositório — entre elas
// eventos-inbox, mfa-sessoes, webauthn-registro e webauthn-autenticacao, todas
// com bloco próprio em supabase/config.toml. Quem fosse implantá-las não as
// encontrava no seletor.
//
// A lista é deliberadamente um allowlist, então este gate NÃO acusa função que
// está no YAML e não no disco (ela pode ter sido removida do repositório e
// continuar implantada); acusa o contrário, que é o drift observado, e exige
// ordem alfabética para o diff da próxima vez ser legível.

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../..", import.meta.url));
const workflow = `${raiz}/.github/workflows/functions-deploy.yml`;
const dirFuncoes = `${raiz}/supabase/functions`;

let yaml;
try {
  yaml = readFileSync(workflow, "utf8");
} catch (error) {
  console.error(`Falha: não foi possível ler ${workflow}: ${error.message}`);
  process.exit(1);
}

const linhas = yaml.split("\n");
const inicio = linhas.findIndex((l) => l.trim() === "options:");
if (inicio === -1) {
  console.error("Falha: bloco `options:` não encontrado em functions-deploy.yml.");
  process.exit(1);
}
const indentacao = `${" ".repeat(linhas[inicio].length - linhas[inicio].trimStart().length + 2)}- `;
const opcoes = [];
for (let i = inicio + 1; i < linhas.length && linhas[i].startsWith(indentacao); i += 1) {
  opcoes.push(linhas[i].slice(indentacao.length).trim());
}
if (opcoes.length === 0) {
  console.error("Falha: o dropdown de deploy está vazio.");
  process.exit(1);
}

// Implantável = diretório com index.ts. `_shared` e afins ficam de fora.
const implantaveis = readdirSync(dirFuncoes, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
  .map((d) => d.name)
  .filter((nome) => existsSync(`${dirFuncoes}/${nome}/index.ts`))
  .sort();

const falhas = [];
const ausentes = implantaveis.filter((f) => !opcoes.includes(f));
if (ausentes.length > 0) {
  falhas.push(
    `${ausentes.length} função(ões) com index.ts fora do dropdown de deploy: ${ausentes.join(", ")}`,
  );
}

const ordenadas = [...opcoes].sort();
const foraDeOrdem = opcoes.findIndex((v, i) => v !== ordenadas[i]);
if (foraDeOrdem !== -1) {
  falhas.push(
    `dropdown fora de ordem alfabética a partir de "${opcoes[foraDeOrdem]}" ` +
      `(esperado "${ordenadas[foraDeOrdem]}")`,
  );
}

const repetidas = opcoes.filter((v, i) => opcoes.indexOf(v) !== i);
if (repetidas.length > 0) {
  falhas.push(`entradas repetidas no dropdown: ${[...new Set(repetidas)].join(", ")}`);
}

if (falhas.length > 0) {
  for (const f of falhas) console.error(`Falha: ${f}`);
  console.error(
    "\nCorrija a lista `options:` de .github/workflows/functions-deploy.yml " +
      "(uma entrada por função com index.ts, em ordem alfabética).",
  );
  process.exit(1);
}

console.log(
  `OK: dropdown de deploy cobre as ${implantaveis.length} Edge Functions implantáveis, em ordem.`,
);
