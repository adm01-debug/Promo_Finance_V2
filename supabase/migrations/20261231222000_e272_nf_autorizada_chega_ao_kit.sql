-- E272: o aviso `nf.autorizada` sai do Finance e chega ao kit.
--
-- Lacuna medida em producao (bwwbeyolnnzppeuhgkcd, 31/12/2026): public.evento_destinos
-- tem UM destino, `supply`, assinando apenas `pagamento.efetuado`. O gatilho de
-- nf.autorizada existe desde a 20261229235000 e publica de verdade, mas eventos_publicar
-- devolve 'sem_destino_ativo' e o aviso nao sai do sistema. Sem ele a tarefa "Faturar e
-- emitir NF" (R-28) nao fecha e a expedicao nao anda (R-29).
--
-- Esta migration so ACRESCENTA o tipo no destino que ja existe, sem tocar no segredo,
-- na url nem no que ele ja assina. Se o destino tiver sido apagado, nao recria nada.

do $$
declare
  v_tipos text[];
begin
  select tipos into v_tipos from public.evento_destinos where nome = 'supply';
  if not found then
    raise notice 'e272: destino supply nao existe, nada a fazer';
    return;
  end if;
  if 'nf.autorizada' = any (v_tipos) or '*' = any (v_tipos) then
    raise notice 'e272: supply ja assina nf.autorizada, nada a fazer';
    return;
  end if;
  update public.evento_destinos
     set tipos = tipos || 'nf.autorizada'::text
   where nome = 'supply'
     and not ('nf.autorizada' = any (tipos))
     and not ('*' = any (tipos));
end;
$$;
