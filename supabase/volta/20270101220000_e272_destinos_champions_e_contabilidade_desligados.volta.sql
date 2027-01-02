-- Volta da E272: apaga apenas os destinos que esta migration criou e que
-- continuam desligados. O `supply` nao entra na lista. Destino que foi ligado
-- depois (ativo = true) fica: virou configuracao em uso. E destino que ja tenha
-- entrega em outbox_entregas fica: apagar violaria a unica FK para evento_destinos
-- (outbox_entregas.destino), e destino desligado nao deveria ter entrega.
delete from public.evento_destinos d
 where d.nome in ('champions', 'contabilidade')
   and d.ativo = false
   and not exists (select 1 from public.outbox_entregas e where e.destino = d.nome);
