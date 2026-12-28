CREATE OR REPLACE FUNCTION private.dupla_avisa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_solicitacao uuid := CASE WHEN TG_TABLE_NAME = 'aprovacao_assinaturas' THEN (to_jsonb(NEW) ->> 'solicitacao_id')::uuid ELSE (to_jsonb(NEW) ->> 'id')::uuid END;
  v_conta uuid;
  v_status text;
  v_texto text;
  v_assinaram uuid[];
  v_nomes text;
  v_titulares uuid[] := ARRAY(SELECT p.user_id FROM public.papeis_alcada_pagamento p WHERE p.ativo AND p.papel IN ('diretora_financeira', 'socio'));
  v_pediu_titular uuid;
  v_libera timestamptz;
BEGIN
  SELECT s.conta_pagar_id, s.status, format('R$ %s, %s', translate(to_char(c.valor, 'FM999,999,999,990.00'), ',.', '.,'), COALESCE(c.fornecedor_nome, c.descricao, 'conta a pagar')),
         (SELECT x FROM unnest(v_titulares) x WHERE x IN (s.user_id, s.solicitado_por, c.user_id) LIMIT 1),
         private.dupla_libera_em(s.id, private.valor_para_alcada(c.id, c.valor))
    INTO v_conta, v_status, v_texto, v_pediu_titular, v_libera
    FROM public.solicitacoes_aprovacao s JOIN public.contas_pagar c ON c.id = s.conta_pagar_id WHERE s.id = v_solicitacao;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;
  SELECT array_agg(a.user_id), string_agg(COALESCE(p.full_name, p.email), ' e ' ORDER BY a.assinado_em) INTO v_assinaram, v_nomes
    FROM public.aprovacao_assinaturas a LEFT JOIN public.profiles p ON p.id = a.user_id
   WHERE a.solicitacao_id = v_solicitacao AND a.como = 'substituto';
  IF v_status = 'aprovado' AND cardinality(v_assinaram) >= 2 THEN
    PERFORM private.avisa_alcada(v_titulares, 'Pagamento liberado por dois substitutos',
      v_texto || '. Assinaram ' || v_nomes || '.'
      || COALESCE(' Sai depois de ' || to_char(v_libera AT TIME ZONE 'America/Sao_Paulo', 'DD/MM "às" HH24:MI') || '; até lá dá para cancelar.', ''), v_conta);
  ELSIF v_status = 'aprovado' AND v_pediu_titular IS NOT NULL THEN
    PERFORM private.avisa_alcada(array_remove(v_titulares, v_pediu_titular), 'Pagamento pedido por um titular foi aprovado',
      v_texto || '. Pediu: ' || (SELECT COALESCE(p.full_name, p.email) FROM public.profiles p WHERE p.id = v_pediu_titular) || '.', v_conta);
  ELSIF v_status = 'pendente' AND v_assinaram IS NOT NULL THEN
    PERFORM private.avisa_alcada(ARRAY(SELECT x FROM private.substitutos_da_conta(v_conta) x WHERE x <> ALL (v_assinaram)),
      'Pagamento espera a sua assinatura', v_texto || '. Já assinou: ' || v_nomes || '.', v_conta);
  ELSIF v_status = 'pendente' AND TG_OP = 'INSERT' THEN
    PERFORM private.avisa_alcada(ARRAY(SELECT x FROM private.quem_aprova(v_conta) x), 'Pagamento espera a sua aprovação', v_texto || '.', v_conta);
  END IF;
  RETURN NEW;
END
$function$
