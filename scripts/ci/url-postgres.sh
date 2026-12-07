#!/usr/bin/env bash
# Normaliza a URL do Postgres de producao para um host que o runner alcanca.
#
# O endpoint direto do Supabase (`db.<ref>.supabase.co`) responde APENAS com
# registro AAAA (IPv6). Runners do GitHub Actions sem rota IPv6 morrem em
# `psql: error: Network is unreachable`, derrubando todos os gates que falam com
# o banco. O pooler da mesma regiao tem registro A e aceita o usuario
# `postgres.<ref>`.
#
# Pooler medido em 2026-12-07: `aws-1-us-east-1`. O AAAA do endpoint direto
# (`2600:1f18:7d97:f603:5d9b:66cf:f783:da37`) esta no /32 da AWS us-east-1, e
# so esse host reconhece o tenant (`postgres.bwwbeyolnnzppeuhgkcd` responde
# "password authentication failed" em vez de "tenant/user not found").
# Sobrescreva com PG_POOLER_HOST quando o projeto mudar de regiao.
#
# Fail-open: qualquer URL que nao case com o padrao direto volta intacta.
set -uo pipefail

url=${1:-}
if [ -z "$url" ]; then
  echo "uso: url-postgres.sh <postgres-url>" >&2
  exit 2
fi

POOLER=${PG_POOLER_HOST:-aws-1-us-east-1.pooler.supabase.com}
RE='^postgres(ql)?://([^:/@]+):([^@]*)@db\.([a-z0-9]+)\.supabase\.co(:[0-9]+)?/(.*)$'

if [[ $url =~ $RE ]]; then
  usuario=${BASH_REMATCH[2]}
  senha=${BASH_REMATCH[3]}
  ref=${BASH_REMATCH[4]}
  banco=${BASH_REMATCH[6]}
  if [ -z "$(getent ahostsv4 "db.$ref.supabase.co" 2>/dev/null)" ]; then
    [ "$usuario" = "postgres" ] && usuario="postgres.$ref"
    printf 'postgresql://%s:%s@%s:5432/%s\n' \
      "$usuario" "$senha" "$POOLER" "$banco"
    exit 0
  fi
fi

printf '%s\n' "$url"
