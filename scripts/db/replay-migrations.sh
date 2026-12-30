#!/usr/bin/env bash
# Replay das migrations do zero num Postgres local efêmero.
#
# Responde à issue #90: "o replay do zero não completa". Com este harness o
# replay completa — o que faltava era reproduzir o ambiente da plataforma
# Supabase e rodar CADA arquivo em UMA transação, como o `supabase db push` faz.
#
# Uso:  bash scripts/db/replay-migrations.sh
# Saída: lista de falhas (arquivo|erro) e o resumo aplicados/falharam/total.
#
# Requisitos (checados antes de rodar; o script aborta nomeando o que falta):
#   - postgresql-16: initdb, pg_ctl, psql, pg_config (todos tomados de PGBIN)
#   - arquivos das extensões que as migrations instalam com CREATE EXTENSION sem
#     tratamento de erro: pg_cron, pg_net, uuid-ossp, pgcrypto, pg_stat_statements.
#     "postgresql-16" sozinho NÃO garante esses pacotes — em Debian/Ubuntu são
#     postgresql-16-cron, postgresql-16-pg-net e postgresql-contrib.
#     A biblioteca .so do pg_cron não é necessária: o replay só cria objetos SQL,
#     não roda o agendador.
# Não precisa de rede.
set -uo pipefail

PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}
DATA=${DATA:-/var/tmp/replaydb}
SOCK=${SOCK:-/var/tmp/pgs}   # curto de propósito: socket unix tem limite de 107 bytes
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIGR="$REPO/supabase/migrations"
BOOT="$REPO/scripts/db/replay-bootstrap.sql"
export PATH="$PGBIN:$PATH"

# Postgres recusa rodar como root. Só então trocamos de usuário; rodando como
# conta comum usamos a própria, porque `su` exigiria autenticação.
if [ "$(id -u)" -eq 0 ]; then
  RUNAS=${RUNAS:-postgres}
  as_pg() { su "$RUNAS" -c "$1"; }
else
  RUNAS=$(id -un)
  as_pg() { bash -c "$1"; }
fi

# pg_config é dependência própria desta checagem, e tem de ser o do mesmo
# PGBIN: um pg_config de outra versão no PATH apontaria para o sharedir errado.
# Sem diagnóstico próprio, o $(...) vazio faria a checagem procurar em
# "/extension/*.control" e acusar todas as extensões como ausentes.
if [ ! -x "$PGBIN/pg_config" ]; then
  echo "abortando: $PGBIN/pg_config não encontrado." >&2
  echo "ajuste PGBIN para o diretório de binários do PostgreSQL 16." >&2
  exit 2
fi
SHAREDIR="$("$PGBIN/pg_config" --sharedir)"
if [ -z "$SHAREDIR" ] || [ ! -d "$SHAREDIR/extension" ]; then
  echo "abortando: pg_config não devolveu um sharedir utilizável ('$SHAREDIR')." >&2
  exit 2
fi

faltando=""
# pg_net não tem pacote em Debian/Ubuntu (só existe nos runners da Supabase).
# O stub versionado em scripts/db/extension-fixtures/ entra aqui, e só aqui: o
# cluster do replay é efêmero e descartado ao final.
if [ ! -f "$SHAREDIR/extension/pg_net.control" ]; then
  if [ -w "$SHAREDIR/extension" ]; then
    cp "$REPO/scripts/db/extension-fixtures/pg_net.control" \
       "$REPO/scripts/db/extension-fixtures/pg_net--0.1.sql" "$SHAREDIR/extension/" \
      && echo "pg_net: instalado o stub local (fixture do repo)"
  fi
  if [ ! -f "$SHAREDIR/extension/pg_net.control" ]; then
    echo "pg_net: stub local ausente e $SHAREDIR/extension não é gravável." >&2
    echo "rode com sudo, ou copie scripts/db/extension-fixtures/pg_net* para lá:" >&2
    echo "  sudo cp $REPO/scripts/db/extension-fixtures/pg_net* $SHAREDIR/extension/" >&2
  fi
fi

for ext in pg_cron pg_net uuid-ossp pgcrypto pg_stat_statements; do
  [ -f "$SHAREDIR/extension/$ext.control" ] || faltando="$faltando $ext"
done
if [ -n "$faltando" ]; then
  echo "abortando: faltam os arquivos destas extensões em $SHAREDIR/extension:$faltando" >&2
  echo "as migrations fazem CREATE EXTENSION delas sem tratamento de erro," >&2
  echo "logo o replay falharia. Instale-as e rode de novo." >&2
  exit 2
fi

if [ ! -d "$DATA/base" ]; then
  rm -rf "$DATA" "$SOCK"; mkdir -p "$DATA" "$SOCK"
  # 0700: o socket aceita conexão como superusuário sem senha (--auth=trust),
  # então só o dono pode alcançá-lo. Sem isso, qualquer conta local do host
  # conectaria como postgres neste banco.
  chmod 700 "$DATA" "$SOCK"
  chown "$RUNAS:$RUNAS" "$DATA" "$SOCK" 2>/dev/null || true
  as_pg "$PGBIN/initdb -D $DATA -U postgres --auth=trust" >/dev/null || exit 1
  # pg_stat_statements é exigido por migrations de telemetria.
  # pg_cron precisa ser pré-carregado: sem isso o CREATE EXTENSION morre com
  # `unrecognized configuration parameter "cron.database_name"` (o .so registra
  # as GUCs no preload) e o replay acusa falha que não existe na Supabase.
  echo "shared_preload_libraries = 'pg_stat_statements,pg_cron'" >> "$DATA/postgresql.conf"
fi

# cluster criado por versão anterior do script: completa o preload sem recriar
if grep -q "^shared_preload_libraries = 'pg_stat_statements'$" "$DATA/postgresql.conf" 2>/dev/null; then
  sed -i "s/^shared_preload_libraries = 'pg_stat_statements'$/shared_preload_libraries = 'pg_stat_statements,pg_cron'/" \
    "$DATA/postgresql.conf"
  as_pg "$PGBIN/pg_ctl -D $DATA -o \"-k $SOCK -p 5433 -c listen_addresses=''\" -l $DATA/pg.log restart" >/dev/null 2>&1
fi

pg_isready -h "$SOCK" -p 5433 -q 2>/dev/null || \
  as_pg "$PGBIN/pg_ctl -D $DATA -o \"-k $SOCK -p 5433 -c listen_addresses=''\" -l $DATA/pg.log start" >/dev/null
sleep 3

# Sem abortar aqui, uma sessão aberta impede o DROP e o replay rodaria sobre o
# banco anterior — o resultado deixaria de ser "do zero" sem ninguém notar.
# O banco chama-se `postgres`, como na Supabase: pg_cron é `relocatable = false`
# e `citus`/`pg_cron` recusam CREATE EXTENSION fora do banco `postgres`
# ("can only create extension in database postgres").
psql -h "$SOCK" -p 5433 -U postgres -d postgres -q -c "DROP DATABASE IF EXISTS replay;" >/dev/null 2>&1
psql -h "$SOCK" -p 5433 -U postgres -d postgres -q -v ON_ERROR_STOP=1 1>/dev/null <<'SQL' \
  || { echo "não foi possível limpar o banco postgres" >&2; exit 1; }
DROP SCHEMA IF EXISTS public CASCADE;
DROP SCHEMA IF EXISTS auth CASCADE;
DROP SCHEMA IF EXISTS storage CASCADE;
DROP SCHEMA IF EXISTS extensions CASCADE;
DROP SCHEMA IF EXISTS vault CASCADE;
DROP SCHEMA IF EXISTS graphql CASCADE;
DROP SCHEMA IF EXISTS realtime CASCADE;
DROP SCHEMA IF EXISTS supabase_migrations CASCADE;
DROP EXTENSION IF EXISTS pg_net CASCADE;
DROP EXTENSION IF EXISTS pg_cron CASCADE;
DROP EXTENSION IF EXISTS pgcrypto CASCADE;
DROP EXTENSION IF EXISTS "uuid-ossp" CASCADE;
DROP EXTENSION IF EXISTS pg_stat_statements CASCADE;
DROP EXTENSION IF EXISTS pg_trgm CASCADE;
DROP EXTENSION IF EXISTS dblink CASCADE;
DROP EXTENSION IF EXISTS btree_gist CASCADE;
SQL
psql -h "$SOCK" -p 5433 -U postgres -d postgres -q -c "CREATE SCHEMA IF NOT EXISTS public;" 1>/dev/null
if ! psql -h "$SOCK" -p 5433 -U postgres -d postgres -q -v ON_ERROR_STOP=1 -f "$BOOT" 1>/dev/null 2>&1; then
  echo "bootstrap falhou — veja $DATA/pg.log" >&2; exit 1
fi

N=0; F=0
for f in "$MIGR"/*.sql; do
  N=$((N + 1))
  # --single-transaction: o CLI do Supabase aplica cada migration numa transação.
  # Sem isso, CREATE TEMP TABLE ... ON COMMIT DROP morre no commit do próprio CREATE
  # e o arquivo falha por um motivo que não existe em produção.
  if ! OUT=$(psql -h "$SOCK" -p 5433 -U postgres -d postgres -q --single-transaction \
               -v ON_ERROR_STOP=1 -f "$f" 2>&1); then
    F=$((F + 1))
    echo "FALHA ${f##*/}: $(echo "$OUT" | grep -m1 'ERROR:' | sed 's/.*ERROR:  //')"
  fi
done
echo "aplicados=$((N - F))  falharam=$F  total=$N"
[ "$F" -eq 0 ] || exit 1

# O GRANT do bootstrap vale para as tabelas que existiam quando ele rodou. As
# migrations criam tabela depois disso e, fora da Supabase, nao herdam privilegio
# nenhum: o replay fecha repetindo os GRANT de plataforma. Sem eles, qualquer teste
# que chame funcao pela API (SET LOCAL ROLE authenticated/service_role) morre em
# "permission denied for table" — um erro de fixture, nao de migration.
# FUNCOES e' o oposto: migration de security hardening revoga EXECUTE de
# authenticated/anon e deixa service_role (ex.: eventos_publicar, que so o
# servidor chama). Dar EXECUTE a esmo aqui apagaria justamente o privilegio que
# o teste confere — o replay passaria a acusar furo que a migration nao tem.
#
# Tabela com escrita revogada: `pagamento_solicitado_parcelas` tira INSERT e
# UPDATE da API de proposito (20261229190300); o replay so' devolve a escrita
# para `service_role`. O teste que confere esse revoke no replay, e nao no
# GRANT do harness, e `pagamento_solicitado_supply.test.sql` (#41).
psql -h "$SOCK" -p 5433 -U postgres -d postgres -q -v ON_ERROR_STOP=1 -c "
  GRANT USAGE ON SCHEMA public TO authenticated, anon, service_role;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
  GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
  GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
" 1>/dev/null

# Os dois REVOKE de security hardening que a repeticao logo abaixo desfaria.
# Ficam aqui, declarados, porque e' o preco de o replay imitar a plataforma:
#   * public.evento_publicacao_falha: so' service_role le (20261216090000). Guarda o
#     payload que nao foi entregue; a API nao pode ver.
#   * public.pagamento_solicitado_parcelas: a API nao escreve (20261229190300); quem
#     grava parcela e' a funcao. Confere em `pagamento_solicitado_supply` (#41).
psql -h "$SOCK" -p 5433 -U postgres -d postgres -q -v ON_ERROR_STOP=1 -c "
  REVOKE ALL ON public.evento_publicacao_falha FROM anon, authenticated;
  REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.pagamento_solicitado_parcelas FROM anon, authenticated;
" 1>/dev/null

# 20260317000928 cria valor_pago/vencimento (contas_receber), nome (fornecedores)
# e diferenca (conciliacoes) como GENERATED ALWAYS, imaginando um schema legado
# que nao tem a coluna. Em producao a coluna ja existia como comum, o ALTER nao
# fez nada e o caminho de escrita ao vivo (fn_sync_valor_pago_movimentacao,
# confirmar_conciliacao) grava nela normalmente. No replay a gerada vence e todo
# UPDATE que escreve nela morre em "can only be updated to DEFAULT" — defeito de
# fixture, que esconde o de producao. Troca a gerada pela comum, como em producao.
psql -h "$SOCK" -p 5433 -U postgres -d postgres -q -v ON_ERROR_STOP=1 -c "
  DO \$\$
  DECLARE
    r RECORD;
    v_def text;
  BEGIN
    FOR r IN
      SELECT c.table_name, c.column_name,
             CASE c.table_name
               WHEN 'contas_receber' THEN CASE c.column_name
                                            WHEN 'valor_pago' THEN 'NUMERIC DEFAULT 0'
                                            WHEN 'vencimento' THEN 'DATE'
                                          END
               WHEN 'fornecedores'   THEN 'TEXT'
               WHEN 'conciliacoes'   THEN 'NUMERIC'
             END AS tipo
        FROM information_schema.columns c
       WHERE c.table_schema = 'public'
         AND c.is_generated = 'ALWAYS'
         AND ((c.table_name = 'contas_receber' AND c.column_name IN ('valor_pago', 'vencimento'))
           OR (c.table_name = 'fornecedores'   AND c.column_name = 'nome')
           OR (c.table_name = 'conciliacoes'   AND c.column_name = 'diferenca'))
    LOOP
      EXECUTE format('SELECT pg_get_expr(d.adbin, d.adrelid) FROM pg_attrdef d
                       JOIN pg_class t ON t.oid = d.adrelid
                       JOIN pg_namespace n ON n.oid = t.relnamespace
                       JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.adnum
                      WHERE n.nspname = ''public'' AND t.relname = %L AND a.attname = %L',
                     r.table_name, r.column_name) INTO v_def;
      EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP EXPRESSION', r.table_name, r.column_name);
      EXECUTE format('UPDATE public.%I SET %I = %s WHERE %I IS NULL', r.table_name, r.column_name, v_def, r.column_name);
    END LOOP;
  END \$\$;
" 1>/dev/null
