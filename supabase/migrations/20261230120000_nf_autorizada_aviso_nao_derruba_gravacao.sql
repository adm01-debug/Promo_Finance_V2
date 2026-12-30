-- Aviso nunca derruba o fato: publicar nf.autorizada e aviso; gravar a nota fiscal e o fato.
-- Antes: se eventos_publicar lancasse excecao (chave vazia, versao invalida, tabela de
-- destino fora do ar, sem permissao), o erro subia pelo gatilho e IMPEDIA a nota de gravar.
-- Agora: a excecao vira registro em evento_publicacao_falha (motivo 'erro_aviso') e a nota
-- grava mesmo assim. O aviso que falhou fica registrado e pode ser republicado.

create or replace function private.notas_fiscais_publica_nf_autorizada_do_vinculo(
  p_nota_fiscal_id uuid,
  p_champions_pedido_id text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nf        record;
  v_vinculo   record;
  v_saiu      text;
  v_evento_id uuid;
begin
  select id, numero, serie, chave_acesso, data_emissao, valor_total, xml_url, empresa_id
    into v_nf
    from public.notas_fiscais
   where id = p_nota_fiscal_id
     and status = 'autorizada';
  if not found then
    return null;
  end if;

  select champions_pedido_id, remessa_id, pedido_numero, despacho_limite, evento_id
    into v_vinculo
    from public.nota_fiscal_pedidos
   where nota_fiscal_id = p_nota_fiscal_id
     and champions_pedido_id = p_champions_pedido_id;
  if not found or v_vinculo.evento_id is not null then
    return null;
  end if;

  begin
    v_saiu := public.eventos_publicar(
    'nf.autorizada', 'finance',
    jsonb_strip_nulls(jsonb_build_object(
      'numero',           v_nf.numero,
      'serie',            v_nf.serie,
      'chave',            v_nf.chave_acesso,
      'autorizada_em',    coalesce(v_nf.data_emissao, now()),
      'valor_total',      coalesce(v_nf.valor_total, 0),
      'danfe_url',        v_nf.xml_url,
      'pedido_numero',    v_vinculo.pedido_numero,
      'remessa_id',       v_vinculo.remessa_id,
      'despacho_limite',  v_vinculo.despacho_limite
    )),
    jsonb_strip_nulls(jsonb_build_object(
      'finance_nf_id',         v_nf.id::text,
      'champions_pedido_id',   v_vinculo.champions_pedido_id,
      'finance_empresa_id',    v_nf.empresa_id::text,
      'singu_empresa_id',      v_nf.empresa_id::text
    )),
    'nf.autorizada:' || v_nf.id::text || ':' || v_vinculo.champions_pedido_id
  );
  -- eventos_publicar devolve TEXTO: um uuid quando publicou, ou
  -- 'sem_destino_ativo' quando nao ha assinante. Publicar e aviso; a nota fiscal
  -- e o fato. Aviso que falha vira registro (evento_publicacao_falha, gravado la),
  -- nunca erro que impede a NF de ser gravada.
  v_evento_id := case when v_saiu ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                      then v_saiu::uuid end;
  if v_evento_id is null then
    return null;
  end if;

  update public.nota_fiscal_pedidos
     set evento_id = v_evento_id
   where nota_fiscal_id = p_nota_fiscal_id
     and champions_pedido_id = p_champions_pedido_id
     and evento_id is null;

  update public.notas_fiscais
     set nf_autorizada_evento_id = coalesce(nf_autorizada_evento_id, v_evento_id)
   where id = p_nota_fiscal_id;

  return v_evento_id;
  exception
    when others then
      -- Aviso NUNCA derruba o fato: registra a falha e devolve null, para a nota gravar.
      begin
        insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo, versao, dados, ids)
        values ('nf.autorizada',
                'nf.autorizada:' || p_nota_fiscal_id::text || ':' || p_champions_pedido_id,
                'finance', 'erro_aviso', 1,
                jsonb_build_object('erro', sqlerrm, 'sqlstate', sqlstate),
                jsonb_build_object('finance_nf_id', p_nota_fiscal_id::text,
                                   'champions_pedido_id', p_champions_pedido_id));
      exception when others then
        raise warning 'aviso nf.autorizada nao registrado para % / %: %', p_nota_fiscal_id, p_champions_pedido_id, sqlerrm;
      end;
      return null;
  end;
end;
$$;
