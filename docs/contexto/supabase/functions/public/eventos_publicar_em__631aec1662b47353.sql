CREATE OR REPLACE FUNCTION public.eventos_publicar_em(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer, p_ocorrido_em timestamp with time zone, p_historico boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id text;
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

  -- Sem destino ativo que assine o tipo não há o que entregar: registrar a
  -- tentativa e sair SEM gravar na outbox (era aqui que o evento se perdia em
  -- silêncio). Devolve 'sem_destino_ativo'; o motivo fica em
  -- evento_publicacao_falha e aparece na coluna `sem_destino` de evento_fila_saude
  -- e como linha `motivo = 'sem_destino'` da mesma view.
  if not exists (
    select 1 from public.evento_destinos d
     where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos))
  ) then
    -- A mesma chave é o mesmo fato (0.23.4): conta a repetição e guarda a primeira tentativa.
    update public.evento_publicacao_falha f set repeticoes = f.repeticoes + 1, ultima_em = now()
     where f.tipo = p_tipo and f.chave_negocio = v_chave and f.motivo = 'sem_destino'
       and f.republicado_em is null and f.dados is not null;
    if not found then
      insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo, versao, dados, ids)
      values (p_tipo, v_chave, p_origem, 'sem_destino', p_versao,
              coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb));
    end if;
    raise warning 'sem_destino_ativo: %', p_tipo;
    return 'sem_destino_ativo';
  end if;

  insert into public.outbox (tipo, versao, origem, dados, ids, chave_unica, ocorrido_em, historico)
  values (p_tipo, p_versao, p_origem, coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb), v_chave,
          coalesce(p_ocorrido_em, now()), coalesce(p_historico, false))
  on conflict (tipo, chave_unica) where chave_unica is not null do nothing
  returning evento_id::text into v_id;

  if v_id is null then
    select o.evento_id::text into v_id from public.outbox o
      where o.tipo = p_tipo and o.chave_unica = v_chave;
    return v_id;                                       -- já publicado: nada novo a entregar
  end if;

  insert into public.outbox_entregas (evento_id, destino)
  select v_id::uuid, d.nome
    from public.evento_destinos d
   where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos));
  return v_id;
end;
$function$
