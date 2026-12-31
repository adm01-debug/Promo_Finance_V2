-- E272: `nf.autorizada` tambem chega ao Champions.
--
-- Lacuna medida em producao (bwwbeyolnnzppeuhgkcd, 01/01/2027):
--   public.evento_destinos tem UM destino, `supply`, assinando apenas
--   `pagamento.efetuado`. O gatilho de nf.autorizada existe desde a 20261229235000
--   e o contrato nf.autorizada@1 diz que o dono e o Finance, mas nenhum destino
--   assina o tipo: eventos_publicar devolve 'sem_destino_ativo' e o aviso nao sai
--   do sistema. Medido agora: 3 NFs 'autorizada', 0 com vinculo a pedido,
--   0 com nf_autorizada_evento_id preenchido -- nenhuma foi anunciada.
--
-- A 20261231222000 ja abriu o caminho para o Supply (acrescentou o tipo no
-- destino que existe). Esta completa a lista de destino com o Champions, que e
-- quem abre a expedicao (R-28/R-29), pelo mesmo caminho: ACRESCENTA o tipo no
-- destino que ja existe e NAO toca em url, segredo nem no que ele ja assina.
--
-- Nada e removido: nenhum DROP TABLE/COLUMN, nenhum DELETE. Destino ausente nao
-- e recriado (quem cria destino e a tela de Barramento, com a url e o segredo).

do $$
declare
  v_tipos text[];
begin
  select tipos into v_tipos from public.evento_destinos where nome = 'champions';
  if not found then
    raise notice 'e272: destino champions nao existe, nada a fazer';
    return;
  end if;
  if 'nf.autorizada' = any (v_tipos) or '*' = any (v_tipos) then
    raise notice 'e272: champions ja assina nf.autorizada, nada a fazer';
    return;
  end if;
  update public.evento_destinos
     set tipos = tipos || 'nf.autorizada'::text
   where nome = 'champions'
     and not ('nf.autorizada' = any (tipos))
     and not ('*' = any (tipos));
end;
$$;

-- O mesmo caminho para o supply, caso a 20261231222000 nao tenha entrado antes
-- desta (ordem de entrada das duas nao e garantida em banco que ja tem a 222000).
do $$
declare
  v_tipos text[];
begin
  select tipos into v_tipos from public.evento_destinos where nome = 'supply';
  if not found then
    return;
  end if;
  if 'nf.autorizada' = any (v_tipos) or '*' = any (v_tipos) then
    return;
  end if;
  update public.evento_destinos
     set tipos = tipos || 'nf.autorizada'::text
   where nome = 'supply'
     and not ('nf.autorizada' = any (tipos))
     and not ('*' = any (tipos));
end;
$$;
