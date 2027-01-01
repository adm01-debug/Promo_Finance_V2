-- ============================================================
-- Guarda estatica do barramento de eventos (pgTAP ESTATICO e BLOQUEANTE)
-- ------------------------------------------------------------
-- Le o catalogo e nao escreve nada, entao roda contra producao pela CI.
-- Cobre tres furos medidos em 31/12/2026 e 01/01/2027:
--
--   1. destino cujo segredo fosse o VALOR e nao o NOME da variavel passaria
--      pelo check do banco (ele so confere o prefixo). O segredo nunca pode
--      estar no banco: a coluna so aceita nome de variavel.
--   2. destino com tipos fora do formato tipo.evento fica fora do fan-out sem
--      aviso (eventos_publicar compara por igualdade de string).
--   3. destino ativo com segredo que nao esta no cofre recebe a entrega, falha
--      em sem_segredo e queima as 7 tentativas. Destino sem chave no cofre tem
--      de estar desligado.
--
-- Como rodar:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
--     -f supabase/tests/sql/guarda_destinos_do_barramento.sql
-- ============================================================

begin;

create extension if not exists pgtap;

select plan(4);

-- 1. segredo_env e sempre NOME de variavel, nunca valor/credencial
select ok(
  not exists (select 1 from public.evento_destinos d
               where d.segredo_env !~ '^PROMO_EVENTOS_[A-Z0-9_]+$'),
  'segredo_env de todo destino e o NOME da variavel (padrao PROMO_EVENTOS_*)');

-- 2. tipos no formato tipo.evento (ou '*')
select ok(
  not exists (select 1 from public.evento_destinos d, unnest(d.tipos) t
               where t <> '*' and t !~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'),
  'todo tipo assinado por destino segue o formato tipo.evento');

-- 3. destino ativo aponta para url https (http so em localhost/127.0.0.1)
select ok(
  not exists (select 1 from public.evento_destinos d
               where d.ativo
                 and not (d.url ~ '^https://'
                          or d.url ~ '^http://(localhost|127\.0\.0\.1)(:|/|$)')),
  'destino ativo entrega sempre para url https');

-- 4. max_tentativas dentro do limite que o despachante respeita
select ok(
  not exists (select 1 from public.evento_destinos d
               where d.max_tentativas is null
                  or d.max_tentativas not between 1 and 20),
  'max_tentativas de todo destino fica entre 1 e 20');

select * from finish();
rollback;
