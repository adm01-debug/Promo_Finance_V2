-- Volta de 20261230120000_nf_autorizada_aviso_nao_derruba_gravacao.sql (PR #1509).
--
-- A PR trocou o corpo de private.notas_fiscais_publica_nf_autorizada_do_vinculo
-- para que uma excecao de eventos_publicar (aviso) virasse registro em
-- evento_publicacao_falha em vez de derrubar a gravacao da nota fiscal.
--
-- A volta devolve EXATAMENTE o corpo que estava em producao antes: sem o bloco
-- `exception when others`, ou seja, a excecao volta a subir. Nenhuma tabela,
-- coluna, indice ou politica e tocada -- a PR nao criou nem apagou estrutura.
--
-- Seguro rodar com dado dentro: so reescreve uma funcao.

CREATE OR REPLACE FUNCTION private.notas_fiscais_publica_nf_autorizada_do_vinculo(p_nota_fiscal_id uuid, p_champions_pedido_id text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end;
$function$;
