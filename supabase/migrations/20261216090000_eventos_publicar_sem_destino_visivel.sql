-- Publicar um evento que nenhum destino ativo assina era indistinguível de
-- sucesso: 1 linha na outbox, 0 entregas, erro nenhum. `private.liberar_parcelas`
-- e `private.processar_pagamento_solicitado` publicam `conta_pagar.liberada` e
-- `conta_pagar.criada` por esse caminho, e `public.evento_destinos` está vazia em
-- produção: o Finance "avisa" Supply e Tarefas sem avisar ninguém, e nada aponta.
-- Alinha `eventos_publicar` ao modelo do kit promo-tarefas (sql/promo_eventos_modelo.sql):
-- a tentativa sem destino fica registrada e publicar sem chave de negócio é recusado.
-- O `on conflict` segue em (chave_unica), que é o índice único desta base
-- (outbox_chave_unica_key); o alinhamento do índice ao kit é etapa separada.

create table if not exists public.evento_publicacao_falha (
  id             bigserial primary key,
  evento_id      uuid,                                -- null: nem chegou à outbox
  tipo           text not null,
  chave_negocio  text,
  origem         text,
  motivo         text not null,                       -- 'sem_destino'
  criado_em      timestamptz not null default now()
);
create index if not exists evento_publicacao_falha_vez_idx
  on public.evento_publicacao_falha (criado_em desc);

alter table public.evento_publicacao_falha enable row level security;
revoke all on public.evento_publicacao_falha from anon, authenticated;
revoke all on sequence public.evento_publicacao_falha_id_seq from anon, authenticated;
grant all on public.evento_publicacao_falha to service_role;
grant usage on sequence public.evento_publicacao_falha_id_seq to service_role;
-- Sem policy para anon/authenticated = nenhuma linha; service_role ignora RLS.

create or replace function public.eventos_publicar(
  p_tipo text,
  p_origem text,
  p_dados jsonb default '{}'::jsonb,
  p_ids jsonb default '{}'::jsonb,
  p_chave_unica text default null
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

  -- Sem destino ativo que assine o tipo não há o que entregar: registra a
  -- tentativa e sai SEM gravar na outbox (era aqui que o evento se perdia).
  if not exists (
    select 1 from public.evento_destinos d
     where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos))
  ) then
    insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    values (p_tipo, v_chave, p_origem, 'sem_destino');
    raise warning 'sem_destino_ativo: %', p_tipo;
    return null;
  end if;

  insert into public.outbox (tipo, origem, dados, ids, chave_unica)
  values (p_tipo, p_origem, coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb), v_chave)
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
revoke all on function public.eventos_publicar(text, text, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.eventos_publicar(text, text, jsonb, jsonb, text) to service_role;
