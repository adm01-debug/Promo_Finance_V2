-- Volta da E272: o destino supply deixa de assinar `nf.autorizada`.
-- Nao apaga o destino, o segredo nem o que ele ja assinava antes.
update public.evento_destinos
   set tipos = array(select t from unnest(tipos) t where t <> 'nf.autorizada')
 where nome = 'supply'
   and 'nf.autorizada' = any (tipos);
