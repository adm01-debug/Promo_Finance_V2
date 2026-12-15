# Fixtures de extensão do replay

As migrations `20251214193742`/`20251214204951` fazem `CREATE EXTENSION pg_net`
**sem tratamento de erro**. O `pg_net` real só existe empacotado nos runners da
Supabase (ele fala HTTP a partir do Postgres) e não tem pacote em Debian/Ubuntu.

Estes arquivos são um stub mínimo — só o suficiente para o replay criar as
views/funções que citam `net.*`. Ele **não** faz requisição de verdade, e por
isso nunca pode ir para um banco de produção: o replay instala extensões num
cluster efêmero descartado ao final.

`scripts/db/replay-migrations.sh` copia estes arquivos para
`$SHAREDIR/extension` quando o `pg_net.control` não está presente no host.
