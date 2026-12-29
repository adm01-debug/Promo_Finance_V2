-- Volta de supabase/migrations/20261229204500_nf_autorizada_publica_e_vinculo_ao_pedido.sql
-- Nao fica em migrations: roda a mao, na ordem, e pode ser aplicado de novo depois
-- (a migration reaplicada devolve tudo).

drop trigger if exists notas_fiscais_publica_nf_autorizada on public.notas_fiscais;
drop function if exists public.notas_fiscais_publica_nf_autorizada();
drop table if exists public.nota_fiscal_pedidos cascade;
alter table public.notas_fiscais drop column if exists nf_autorizada_evento_id;
