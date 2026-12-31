-- Volta da 20270101090000_e272_destinos_contabilidade_e_nf_ao_champions.
-- Tira `nf.autorizada` dos destinos que esta migration acrescentou, e nada mais:
-- os outros tipos que cada destino assina ficam, a url e o segredo ficam, e a
-- linha do destino nunca e apagada. Quem tinha o tipo antes nao volta a ser tocado
-- porque a retirada e so onde o tipo esta: se outro sistema passou a publica-lo
-- depois, reative pelo Barramento em vez de rodar esta volta.
do $$
begin
  update public.evento_destinos
     set tipos = array_remove(tipos, 'nf.autorizada')
   where nome in ('champions', 'supply')
     and 'nf.autorizada' = any (tipos)
     and '*' <> all (tipos);
end;
$$;
