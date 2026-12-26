-- Kit promo-tarefas 0.19.12 (TAREFA do coordenador, item (1) da #1043).
--
-- Duas coisas que o modelo do kit (sql/promo_eventos_modelo.sql) tem e o
-- Finance ainda não tinha:
--
-- 1. `eventos_publicar` com p_versao (a versão do CONTRATO do evento, que vai
--    em outbox.versao e no envelope) — a assinatura de 6 argumentos que a ponte
--    do módulo de tarefas exige (`to_regprocedure(...text,integer)` em
--    20261222200000_promo_tarefas.sql:678 e :996). Sem ela a ponte nasce inerte
--    e tarefa.concluida/cancelada/reaberta nunca saem.
--
--    ADAPTAÇÃO DELIBERADA ao que já roda aqui (20261216090000_eventos_publicar_
--    sem_destino_visivel.sql): o kit devolve null e NÃO grava na outbox quando
--    nenhum destino assina o tipo; aqui continua gravando e devolvendo o
--    evento_id, com a tentativa registrada em evento_publicacao_falha. O motivo
--    está no comentário da própria função: `registrar_comprovante_pagamento_pix`
--    guarda o retorno em asaas_transfers.pagamento_efetuado_evento_id como marca
--    de "já anunciei". Trocado isso, cada chamada anuncia de novo e o payload do
--    evento não fica em lugar nenhum.
--
--    A assinatura de 5 argumentos SAI antes do create, como no kit. As 13
--    chamadas de 5 argumentos que já existem nas migrations continuam valendo
--    pelo DEFAULT de p_versao — mas com as duas no banco toda chamada de 5
--    argumentos vira `function ... is not unique` (testado: argumentos literais
--    entram como `unknown` e a resolução cai no passe de defaults, onde as duas
--    casam). Uma assinatura só, com default, atende as duas formas.
--
-- 2. `eventos_republicar_sem_destino()`: o fato (dados e ids) passa a ficar
--    guardado junto da tentativa sem destino, e volta para a outbox quando o
--    destino passa a existir. Antes, publicar antes de o destino ser cadastrado
--    guardava só tipo e chave — o conteúdo ia embora.

alter table public.evento_publicacao_falha
  add column if not exists versao         int,
  add column if not exists dados          jsonb,
  add column if not exists ids            jsonb,
  add column if not exists republicado_em timestamptz;

create index if not exists evento_publicacao_falha_aberta_idx
  on public.evento_publicacao_falha (tipo, id) where republicado_em is null;

-- Uma assinatura por nome: com a de 5 argumentos no banco, a de 6 com default
-- deixa a chamada de 5 ambígua (ver o comentário do topo). Reaplicável: na 2ª
-- vez o drop não acha nada.
drop function if exists public.eventos_publicar(text, text, jsonb, jsonb, text);
-- A 20261226240000 ja cria a de 6 argumentos; sem este segundo drop o
-- `create or replace` abaixo falha com "cannot change return type".
drop function if exists public.eventos_publicar(text, text, jsonb, jsonb, text, int);

create or replace function public.eventos_publicar(
  p_tipo text,
  p_origem text,
  p_dados jsonb default '{}'::jsonb,
  p_ids jsonb default '{}'::jsonb,
  p_chave_unica text default null,
  p_versao int default 1
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_chave text := nullif(btrim(coalesce(p_chave_unica, '')), '');
begin
  -- Sem chave de negócio não há idempotência: publicar assim é o caminho do
  -- pagamento em dobro. Recusar é mais barato que descobrir depois.
  if v_chave is null then
    raise exception 'chave_negocio_obrigatoria: %', p_tipo using errcode = '22023';
  end if;
  if p_versao is null or p_versao < 1 then
    raise exception 'versao_invalida: % v%', p_tipo, p_versao using errcode = '22023';
  end if;

  -- Sem destino ativo que assine o tipo: a tentativa fica registrada (com o fato
  -- inteiro, para eventos_republicar_sem_destino devolver depois), mas o evento
  -- CONTINUA indo para a outbox e a função segue devolvendo o evento_id — ver o
  -- comentário do cabeçalho.
  if not exists (
    select 1 from public.evento_destinos d
     where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos))
  ) then
    insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo, versao, dados, ids)
    values (p_tipo, v_chave, p_origem, 'sem_destino', p_versao,
            coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb));
    raise warning 'sem_destino_ativo: %', p_tipo;
  end if;

  insert into public.outbox (tipo, versao, origem, dados, ids, chave_unica)
  values (p_tipo, p_versao, p_origem, coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb), v_chave)
  on conflict (chave_unica) do nothing
  returning evento_id into v_id;

  if v_id is null then
    select o.evento_id into v_id from public.outbox o where o.chave_unica = v_chave;
    return v_id;                                       -- já publicado: nada novo a entregar
  end if;

  insert into public.outbox_entregas (evento_id, destino)
  select v_id, d.nome
    from public.evento_destinos d
   where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos));
  return v_id;
end;
$$;
revoke all on function public.eventos_publicar(text, text, jsonb, jsonb, text, integer) from public, anon, authenticated;
grant execute on function public.eventos_publicar(text, text, jsonb, jsonb, text, integer) to service_role;

-- Publicação que ficou sem destino volta para a fila quando o destino passa a
-- existir (sistema novo entrando, destino reativado, tipo acrescentado à
-- assinatura). Republica pelo mesmo eventos_publicar, então a chave de negócio
-- continua valendo: a mesma tentativa registrada duas vezes vira UM evento.
-- Devolve quantos registros foram resolvidos. p_tipo nulo = todos os tipos.
create or replace function public.eventos_republicar_sem_destino(
  p_tipo text default null,
  p_limite int default 500
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_id uuid;
  v_n int := 0;
begin
  if p_limite is null or p_limite < 1 then
    raise exception 'limite_invalido' using errcode = '22023';
  end if;
  for r in
    select f.id, f.tipo, f.origem, f.dados, f.ids, f.chave_negocio, f.versao
      from public.evento_publicacao_falha f
     where f.motivo = 'sem_destino'
       and f.republicado_em is null
       and f.dados is not null
       and (p_tipo is null or f.tipo = p_tipo)
       and exists (select 1 from public.evento_destinos d
                    where d.ativo and (f.tipo = any (d.tipos) or '*' = any (d.tipos)))
     order by f.id
     limit p_limite
       for update of f skip locked
  loop
    v_id := public.eventos_publicar(r.tipo, r.origem, r.dados, r.ids, r.chave_negocio, coalesce(r.versao, 1));
    if v_id is not null then
      update public.evento_publicacao_falha
         set republicado_em = now()
       where id = r.id;
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$$;
revoke all on function public.eventos_republicar_sem_destino(text, integer) from public, anon, authenticated;
grant execute on function public.eventos_republicar_sem_destino(text, integer) to service_role;
