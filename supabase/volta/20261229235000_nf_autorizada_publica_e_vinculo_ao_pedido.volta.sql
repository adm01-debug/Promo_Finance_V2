-- Volta de supabase/migrations/20261229235000_nf_autorizada_publica_e_vinculo_ao_pedido.sql
-- Nao fica em migrations: roda a mao, na ordem, e pode ser aplicado de novo depois
-- (a migration reaplicada devolve tudo).

drop trigger if exists nota_fiscal_pedidos_publica_para_nf_autorizada on public.nota_fiscal_pedidos;
drop function if exists public.nota_fiscal_pedidos_publica_para_nf_autorizada();
drop trigger if exists notas_fiscais_publica_nf_autorizada on public.notas_fiscais;
drop function if exists public.notas_fiscais_publica_nf_autorizada();
drop function if exists private.notas_fiscais_publica_nf_autorizada_do_vinculo(uuid, text);
drop table if exists public.nota_fiscal_pedidos cascade;
alter table public.notas_fiscais drop column if exists nf_autorizada_evento_id;
