-- 20261208100000 — gate26_remover_tmp_probe_045
--
-- Reconstruída por inspeção do estado atual de produção: statements NULL em
-- supabase_migrations.schema_migrations e, diferente das outras, aqui o objeto
-- original não existe mais para ser lido. Verificado em produção: nenhuma
-- relação `tmp_probe%` em `public` (0 linhas em pg_class).
--
-- O que faz: remove a sonda temporária criada para investigar o Gate #26 de
-- drift de baseline. Replay é no-op num banco que nunca teve a sonda.
--
-- NÃO VERIFICADO: o tipo exato do objeto original (tabela, view ou função) não
-- é recuperável. O DROP abaixo cobre relações; se a sonda era função, nada é
-- removido e o resultado continua igual ao de produção.

DROP TABLE IF EXISTS public.tmp_probe_045 CASCADE;
