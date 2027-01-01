#!/usr/bin/env bash
# Etapa E154: alarme de publicação — funções e banco.
# Só leitura no canônico: inventário de funções (Management API) e ledger de
# migrations (SELECT numa conexão read-only para o script). Nunca publica, nunca
# aplica migration. Falha de credencial/consulta vira warning "não verificado";
# ausência de função, função velha ou migration pendente falha o job com ::error::.
set -uo pipefail

CANONICO="bwwbeyolnnzppeuhgkcd"
RAIZ="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$RAIZ"
EDGE="$RAIZ/scripts/edge-deploy"
SHA="${GITHUB_SHA:-local}"
RESUMO="${GITHUB_STEP_SUMMARY:-/dev/null}"
FALHOU=0

anotar() {
  printf '%s\n' "$*" >> "$RESUMO"
}

echo "## Publicação (main × canônico)" >> "$RESUMO"
anotar ""
anotar "- Main conferida: \`${SHA:0:7}\`"
anotar ""

# --- Funções -----------------------------------------------------------------
medir_funcoes() {
  if [ -z "${SUPABASE_ACCESS_TOKEN:-}" ] || [ -z "${PROD_PROJECT_REF:-}" ]; then
    echo "::warning::SUPABASE_ACCESS_TOKEN ou PROD_PROJECT_REF ausente — publicação de funções não verificada."
    anotar "**Não verificado** — credencial de leitura ausente."
    return 0
  fi
  if [ "$PROD_PROJECT_REF" != "$CANONICO" ]; then
    echo "::warning::PROD_PROJECT_REF ('$PROD_PROJECT_REF') não é o canônico — publicação de funções não verificada."
    anotar "**Não verificado** — o alvo não é o canônico."
    return 0
  fi

  node "$EDGE/lista-esperada.mjs" --repo . --rev HEAD --output /tmp/expected-functions.json || return 1

  if ! supabase functions list --project-ref "$CANONICO" --output json > /tmp/remote-functions.json 2>/tmp/remote-err.txt; then
    echo "::warning::\`supabase functions list\` falhou — publicação de funções não verificada ($(head -c 300 /tmp/remote-err.txt))"
    anotar "**Não verificado** — inventário remoto indisponível."
    return 0
  fi

  if ! node "$EDGE/publicacao-parity.mjs" \
      --expected /tmp/expected-functions.json \
      --remote /tmp/remote-functions.json \
      --main-sha "$SHA" \
      --output publication-parity.json; then
    FALHOU=1
  fi

  node -e '
    const a = require("./publication-parity.json");
    const l = [];
    l.push(`- Funções na main: ${a.expected_count}`);
    l.push(`- Funções no canônico: ${a.remote_count}`);
    l.push(`- Ausentes: ${a.ausentes.length}`);
    l.push(`- Desatualizadas: ${a.desatualizadas.length}`);
    l.push(`- Sem comparação (inventário sem data): ${a.sem_comparacao.length}`);
    if (a.ausentes.length + a.desatualizadas.length > 0) {
      l.push("", "| Função | Motivo | Último commit em main | Publicada em |", "|---|---|---|---|");
      for (const x of a.ausentes) l.push(`| \`${x.fn}\` | ${x.motivo} | - | - |`);
      for (const x of a.desatualizadas) l.push(`| \`${x.fn}\` | atrasada | ${x.ultimo_commit} | ${x.publicado} |`);
    }
    if (a.remotas_sem_arquivo_local.length) {
      l.push("", `Publicadas sem arquivo na main (informe): ${a.remotas_sem_arquivo_local.join(", ")}`);
    }
    require("node:fs").appendFileSync(process.env.RESUMO_ALARME || "/dev/null", l.join("\n") + "\n");
  ' 2>/dev/null || true
  return 0
}

# --- Banco -------------------------------------------------------------------
medir_banco() {
  if [ -z "${PROD_DB_URL:-}" ]; then
    echo "::warning::PROD_DB_URL ausente — paridade de migrations não verificada."
    anotar "**Não verificado** — credencial de leitura ausente."
    return 0
  fi
  if ! psql "$PROD_DB_URL" -At -v ON_ERROR_STOP=1 \
      -c "select version from supabase_migrations.schema_migrations order by version" \
      > /tmp/remote-versions.txt 2>/tmp/psql-err.txt; then
    echo "::warning::Leitura do ledger falhou — paridade de migrations não verificada ($(head -c 300 /tmp/psql-err.txt))"
    anotar "**Não verificado** — ledger de produção indisponível."
    return 0
  fi

  if ! node "$EDGE/banco-parity.mjs" \
      --ledger /tmp/remote-versions.txt \
      --migrations supabase/migrations \
      --main-sha "$SHA" \
      --output banco-parity.json; then
    FALHOU=1
  fi

  node -e '
    const a = require("./banco-parity.json");
    const l = [];
    l.push(`- Migrations no repo: ${a.versions_locais}`);
    l.push(`- Versões no ledger de produção: ${a.versions_aplicadas}`);
    l.push(`- Última aplicada: \`${a.ultima_aplicada ?? "-"}\``);
    l.push(`- Pendentes na main: ${a.pendentes.length}`);
    l.push(`- No ledger sem arquivo no repo (relatório): ${a.divergentes.length}`);
    if (a.pendentes.length) {
      l.push("", "| Arquivo | Versão |", "|---|---|");
      for (const p of a.pendentes) l.push(`| \`${p.arquivo}\` | ${p.versao} |`);
    }
    require("node:fs").appendFileSync(process.env.RESUMO_ALARME || "/dev/null", l.join("\n") + "\n");
  ' 2>/dev/null || true
  return 0
}

export RESUMO_ALARME="$RESUMO"
anotar "### Funções"
medir_funcoes
anotar ""
anotar "### Banco"
medir_banco

if [ "$FALHOU" -ne 0 ]; then
  echo "::error::publicação atrás da main — ver resumo do job (função ausente/atrasada ou migration pendente)"
  exit 1
fi
echo "Sem obstáculo detectado — ver o resumo do job para o que foi ou não verificado."