#!/usr/bin/env bash
# Normaliza a URL do Postgres de producao para um host que o runner alcanca.
#
# O endpoint direto do Supabase (`db.<ref>.supabase.co`) responde APENAS com
# registro AAAA (IPv6). Runner do GitHub Actions sem rota IPv6 morre em
# `psql: error: Network is unreachable`, derrubando todos os gates de banco.
# O pooler da mesma regiao tem registro A e aceita o usuario `postgres.<ref>`.
#
# Pooler medido em 2026-12-07: `aws-1-us-east-1`. O AAAA do endpoint direto
# (`2600:1f18:7d97:f603:5d9b:66cf:f783:da37`) esta no /32 da AWS us-east-1, e
# so esse host reconhece o tenant (responde "password authentication failed"
# em vez de "tenant/user not found"). Sobrescreva com PG_POOLER_HOST.
#
# Regra de ouro: reescrever SO o host e o nome do usuario, nunca remontar a
# URL campo a campo — senha com `@`, `:` ou `%` quebraria a remontagem.
#
# Fail-open: qualquer URL que nao seja o endpoint direto volta intacta.
set -uo pipefail

url=${1:-}
if [ -z "$url" ]; then
  echo "uso: url-postgres.sh <postgres-url>" >&2
  exit 2
fi

POOLER=${PG_POOLER_HOST:-aws-1-us-east-1.pooler.supabase.com}
RE_HOST='@db\.([a-z0-9]+)\.supabase\.co(:[0-9]+)?/'

if printf '%s' "$url" | grep -Eq "$RE_HOST"; then
  # Se o runner alcanca o endpoint direto (rota IPv6 viva), nao ha o que mudar:
  # a URL original e a que o resto do pipeline ja usa ha meses.
  if timeout 5 bash -c "exec 3<>/dev/tcp/db.$(printf '%s' "$url" | sed -nE 's#.*@db\.([a-z0-9]+)\.supabase\.co.*#\1#p').supabase.co/5432" 2>/dev/null; then
    printf '%s\n' "$url"
    exit 0
  fi
  ref=$(printf '%s' "$url" | sed -nE 's#.*@db\.([a-z0-9]+)\.supabase\.co.*#\1#p')
  novo=$(printf '%s' "$url" | sed -E "s#@db\.${ref}\.supabase\.co(:[0-9]+)?/#@${POOLER}:5432/#")
  # usuario `postgres` puro -> `postgres.<ref>` (o pooler exige o tenant no nome)
  novo=$(printf '%s' "$novo" | sed -E "s#://postgres:#://postgres.${ref}:#")
  # O Supavisor so aceita conexao TLS. Se a URL do endpoint direto vinha com
  # sslmode=disable/prefer, o handshake morre antes da autenticacao.
  if printf '%s' "$novo" | grep -q 'sslmode='; then
    novo=$(printf '%s' "$novo" | sed -E 's#([?&])sslmode=[a-z]+#\1sslmode=require#')
  else
    case "$novo" in
      *"?"*) novo="${novo}&sslmode=require" ;;
      *) novo="${novo}?sslmode=require" ;;
    esac
  fi
  printf '%s\n' "$novo"
  exit 0
fi

printf '%s\n' "$url"
