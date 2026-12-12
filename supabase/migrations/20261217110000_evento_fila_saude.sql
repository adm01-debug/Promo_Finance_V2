-- E016 / RB-004: view de saude da fila de eventos (uma linha por destino).
--
-- Por que existe: o Finance tem 12 das 13 funcoes `eventos_*` do kit e a tabela
-- `evento_publicacao_falha`, mas nao tem a view que le esse estado. Sem ela nao ha
-- como responder "quantos eventos estao pendentes, com erro ou mortos por destino,
-- e qual a idade do mais velho ainda por entregar" sem escrever a consulta na mao.
-- O Supply ja roda esta view; esta migration fecha a paridade do kit entre os dois.
--
-- Copia fiel de sql/promo_eventos_modelo.sql do promo-tarefas (kit 0.12.0), secao 4.2.
-- `sem_destino` e o total de publicacoes que nao tinham destino ativo: essas nao tem
-- destino por definicao, entao o numero repete em todas as linhas de proposito.
-- So service_role le (as edges e os gatilhos); o app nao enxerga a fila.
create or replace view public.evento_fila_saude as
select d.nome                                                           as destino,
       d.ativo,
       count(*) filter (where e.status = 'pendente')                    as pendentes,
       count(*) filter (where e.status in ('erro', 'enviando') and e.ultimo_erro is not null) as com_erro,
       count(*) filter (where e.status = 'morto')                       as mortos,
       (select count(*) from public.evento_publicacao_falha f where f.motivo = 'sem_destino') as sem_destino,
       coalesce(round(extract(epoch from (now() - min(o.ocorrido_em)
         filter (where e.status in ('pendente', 'erro', 'enviando')))) / 60.0, 2), 0) as idade_minutos
  from public.evento_destinos d
  left join public.outbox_entregas e on e.destino = d.nome
  left join public.outbox o on o.evento_id = e.evento_id
 group by d.nome, d.ativo;
revoke all on public.evento_fila_saude from public, anon, authenticated;
grant select on public.evento_fila_saude to service_role;
