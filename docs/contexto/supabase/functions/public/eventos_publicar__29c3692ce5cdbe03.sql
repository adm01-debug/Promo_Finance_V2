CREATE OR REPLACE FUNCTION public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb DEFAULT '{}'::jsonb, p_ids jsonb DEFAULT '{}'::jsonb, p_chave_unica text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid;
  v_chave text := nullif(btrim(coalesce(p_chave_unica, '')), '');
begin
  -- Sem chave de negócio não há idempotência: publicar assim é o caminho do
  -- pagamento em dobro. Recusar é mais barato que descobrir depois.
  if v_chave is null then
    raise exception 'chave_negocio_obrigatoria: %', p_tipo using errcode = '22023';
  end if;

  -- Sem destino ativo que assine o tipo não há o que entregar. A tentativa fica
  -- registrada aqui, mas o evento CONTINUA indo para a outbox e a função segue
  -- devolvendo o evento_id. O modelo do kit devolve null e não grava; aqui isso
  -- seria pior: `public.registrar_comprovante_pagamento_pix` guarda o retorno em
  -- `asaas_transfers.pagamento_efetuado_evento_id` e usa esse campo como marca de
  -- "já anunciei". Com null a marca nunca é gravada, cada chamada anuncia de novo
  -- e o payload do evento não fica em lugar nenhum — irrecuperável quando o
  -- destino for cadastrado. Medido em Postgres 16 local: 3 chamadas seguidas
  -- devolveram {emitido:true, evento_id:null} com a outbox vazia.
  if not exists (
    select 1 from public.evento_destinos d
     where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos))
  ) then
    insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo)
    values (p_tipo, v_chave, p_origem, 'sem_destino');
    raise warning 'sem_destino_ativo: %', p_tipo;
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
$function$
