CREATE OR REPLACE FUNCTION private.finance_fato_publicar(p_tipo text, p_origem text, p_dados jsonb DEFAULT '{}'::jsonb, p_ids jsonb DEFAULT '{}'::jsonb, p_chave_unica text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_ret   text;
  v_id    uuid;
  v_chave text := nullif(btrim(coalesce(p_chave_unica, '')), '');
begin
  -- Recusa chave vazia e registra a tentativa sem destino (as duas regras sao do kit).
  v_ret := public.eventos_publicar(p_tipo, p_origem, p_dados, p_ids, p_chave_unica);

  if v_ret = 'sem_destino_ativo' then
    insert into public.outbox (tipo, versao, origem, dados, ids, chave_unica)
    values (p_tipo, 1, p_origem, coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb), v_chave)
    on conflict (tipo, chave_unica) where chave_unica is not null do nothing
    returning evento_id into v_id;
    if v_id is null then
      select o.evento_id into v_id from public.outbox o
       where o.tipo = p_tipo and o.chave_unica = v_chave;
    end if;
    return v_id;
  end if;

  v_id := v_ret::uuid;
  insert into public.outbox_entregas (evento_id, destino)
  select v_id, d.nome
    from public.evento_destinos d
   where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos))
  on conflict (evento_id, destino) do nothing;
  return v_id;
end;
$function$
