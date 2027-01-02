-- E272: os destinos `champions` e `contabilidade` nascem no barramento DESLIGADOS,
-- so guardando o NOME da variavel do segredo; o supply fica intacto; evento
-- publicado com eles desligados nao enfileira entrega para eles.
-- plan(10).
begin;
create extension if not exists pgtap;

select plan(10);

-- 1. os dois destinos existem
select ok(
  (select count(*)::int from public.evento_destinos
    where nome in ('champions', 'contabilidade')) = 2,
  'champions e contabilidade existem em evento_destinos');

-- 2. os dois nascem desligados
select ok(
  not exists (select 1 from public.evento_destinos
               where nome in ('champions', 'contabilidade') and ativo),
  'champions e contabilidade estao ativo = false');

-- 3. segredo so o nome da variavel (padrao do kit), nunca valor
select ok(
  (select segredo_env from public.evento_destinos where nome = 'champions') = 'PROMO_EVENTOS_CHAMPIONS'
  and (select segredo_env from public.evento_destinos where nome = 'contabilidade') = 'PROMO_EVENTOS_CONTABILIDADE'
  and not exists (select 1 from public.evento_destinos
                   where nome in ('champions', 'contabilidade')
                     and segredo_env !~ '^PROMO_EVENTOS_[A-Z0-9_]+$'),
  'segredo_env guarda o NOME da variavel, no padrao do barramento');

-- 4. urls https validas e tipos no formato do contrato
select ok(
  (select bool_and(url ~ '^https://') from public.evento_destinos
    where nome in ('champions', 'contabilidade'))
  and (select bool_and(cardinality(tipos) > 0) from public.evento_destinos
        where nome in ('champions', 'contabilidade'))
  and not exists (select 1 from public.evento_destinos d,
                         unnest(d.tipos) t
                   where d.nome in ('champions', 'contabilidade')
                     and t <> '*' and t !~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$'),
  'url https valida e tipos no formato tipo.evento');

-- 5. champions assina nf.autorizada e pagamento.efetuado
select ok(
  (select 'nf.autorizada' = any(tipos) and 'pagamento.efetuado' = any(tipos)
     from public.evento_destinos where nome = 'champions'),
  'champions assina nf.autorizada e pagamento.efetuado');

-- 6. contabilidade assina nf.autorizada e pagamento.efetuado
select ok(
  (select 'nf.autorizada' = any(tipos) and 'pagamento.efetuado' = any(tipos)
     from public.evento_destinos where nome = 'contabilidade'),
  'contabilidade assina nf.autorizada e pagamento.efetuado');

-- 7. o supply, se existir (producao), nao foi tocado por esta migration
select is(
  (select count(*)::int from public.evento_destinos
    where nome = 'supply' and ativo = false),
  0,
  'supply nao foi desligado por esta migration');

-- 8. publicar um tipo que so eles assinam desligados: nenhuma entrega para eles
do $$
declare
  v_id text;
begin
  v_id := public.eventos_publicar('e272.somente_desligado', 'finance',
            '{}'::jsonb, '{}'::jsonb, 'e272:desligado:1');
  raise notice 'eventos_publicar devolveu: %', v_id;
end;
$$;
select ok(
  not exists (select 1 from public.outbox_entregas e
               where e.destino in ('champions', 'contabilidade')),
  'destino desligado nao recebe entrega nova');

-- 9. e a publicacao do tipo registra a tentativa (sem_destino_ativo), nao some
select ok(
  exists (select 1 from public.evento_publicacao_falha f
           where f.tipo = 'e272.somente_desligado'
             and f.chave_negocio = 'e272:desligado:1'),
  'publicacao sem destino ativo fica registrada em evento_publicacao_falha');

-- 10. idempotencia: reaplicar o insert nao duplica nem muda o que existe
insert into public.evento_destinos (nome, url, tipos, segredo_env, ativo, max_tentativas)
values
  ('champions',
   'https://usyxfpqlsspldubptrdl.supabase.co/functions/v1/eventos-inbox',
   array['nf.autorizada', 'pagamento.efetuado']::text[],
   'PROMO_EVENTOS_CHAMPIONS', false, 8),
  ('contabilidade',
   'https://bwwbeyolnnzppeuhgkcd.supabase.co/functions/v1/eventos-inbox',
   array['nf.autorizada', 'pagamento.efetuado']::text[],
   'PROMO_EVENTOS_CONTABILIDADE', false, 8)
on conflict (nome) do nothing;
select ok(
  (select count(*)::int from public.evento_destinos
    where nome in ('champions', 'contabilidade')) = 2,
  'repetir o insert nao duplica destino');

select * from finish();
rollback;
