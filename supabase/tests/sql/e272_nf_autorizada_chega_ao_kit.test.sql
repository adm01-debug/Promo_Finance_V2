-- E272: o destino `supply` assina `nf.autorizada`, e o gatilho publica de verdade
-- (outbox recebe a linha, em vez de 'sem_destino_ativo'). plan(4).
begin;
create extension if not exists pgtap;

select plan(4);

-- O replay nao tem notas_fiscais.xml_url (existe em producao, veio por fora das
-- migrations). A coluna e criada aqui so para o teste rodar nos dois ambientes;
-- o gatilho real a le e a migration nao a toca.
alter table public.notas_fiscais add column if not exists xml_url text;

-- 1. o destino assina o tipo
select ok(
  exists (select 1 from public.evento_destinos d
           where d.nome = 'supply' and d.ativo
             and ('nf.autorizada' = any (d.tipos) or '*' = any (d.tipos))),
  'o destino supply assina nf.autorizada');

insert into public.empresas (id, cnpj, razao_social, ativo, is_padrao)
values ('e2720000-0000-4000-8000-000000000001', '27227227000127', 'Empresa E272', true, false);

insert into public.notas_fiscais
  (id, empresa_id, numero, serie, natureza_operacao, cliente_nome,
   valor_produtos, valor_total, status, data_emissao)
values ('e2720000-0000-4000-8000-0000000000aa',
        'e2720000-0000-4000-8000-000000000001',
        '9272', '1', 'venda', 'Cliente E272', 100.00, 100.00, 'autorizada', now());

insert into public.nota_fiscal_pedidos (nota_fiscal_id, champions_pedido_id, pedido_numero)
values ('e2720000-0000-4000-8000-0000000000aa', 'CH-E272-1', 'PED-9272');

-- 2. o aviso entrou na outbox para o supply
select ok(
  exists (select 1 from public.outbox_entregas e
            join public.outbox o on o.evento_id = e.evento_id
           where o.tipo = 'nf.autorizada'
             and o.chave_unica like 'nf.autorizada:e2720000-0000-4000-8000-0000000000aa:%'
             and e.destino = 'supply'),
  'a NF autorizada enfileirou o aviso para o supply');

-- 3. o fato nao se perdeu e o vinculo ficou marcado
select ok(
  (select evento_id is not null from public.nota_fiscal_pedidos
    where nota_fiscal_id = 'e2720000-0000-4000-8000-0000000000aa'),
  'o vinculo guardou o evento publicado');

-- 4. uma vez so: a NF autorizada nao publica de novo
update public.nota_fiscal_pedidos
   set pedido_numero = 'PED-9272-R'
 where nota_fiscal_id = 'e2720000-0000-4000-8000-0000000000aa';
select is(
  (select count(*)::int from public.outbox o
    where o.tipo = 'nf.autorizada'
      and o.chave_unica like 'nf.autorizada:e2720000-0000-4000-8000-0000000000aa:%'),
  1,
  'a mesma NF nao publica duas vezes');

select * from finish();
rollback;
