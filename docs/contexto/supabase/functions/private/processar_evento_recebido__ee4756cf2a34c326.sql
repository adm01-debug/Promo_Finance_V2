CREATE OR REPLACE FUNCTION private.processar_evento_recebido(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  e public.evento_inbox%ROWTYPE;
  v_gatilho text;
  v_oc uuid;
BEGIN
  SELECT * INTO e FROM public.evento_inbox WHERE evento_id = p_evento_id;
  IF NOT FOUND OR e.processado_em IS NOT NULL THEN
    RETURN false;
  END IF;
  v_gatilho := private.gatilho_do_evento(e.tipo);
  IF e.tipo <> 'pagamento.solicitado' AND v_gatilho IS NULL THEN
    -- Tipo que o Finance ainda não trata: fica guardado, mas VISÍVEL.
    -- `processado_em` continua nulo para que `eventos_reprocessar_entrada`
    -- pegue a mesma linha quando o tratamento existir.
    INSERT INTO public.evento_inbox_erros (evento_id, tipo, erro)
    VALUES (e.evento_id, e.tipo, 'tipo_nao_tratado: ' || e.tipo)
    ON CONFLICT (evento_id) DO UPDATE
      SET erro = EXCLUDED.erro, tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(), resolvido_em = NULL;
    RETURN false;
  END IF;

  BEGIN
    IF e.tipo = 'pagamento.solicitado' THEN
      IF COALESCE(e.origem, '') NOT IN ('supply', 'promo_supply') THEN
        RAISE EXCEPTION 'pagamento.solicitado de origem não aceita: %', COALESCE(e.origem, '(vazia)');
      END IF;
      PERFORM private.processar_pagamento_solicitado(e.evento_id, e.origem, e.ids, e.dados);
    ELSE
      v_oc := private.oc_do_evento(e.ids, e.dados);
      IF v_oc IS NULL THEN
        RAISE EXCEPTION '% sem a OC (ids.supply_pedido_compra_id / dados.compra.id)', e.tipo;
      END IF;
      -- Mesma trava por OC da criação das parcelas: sem ela, um gatilho que
      -- confirma depois do EXISTS do pagamento mas antes do INSERT da parcela
      -- liberava zero linhas e a parcela ficava presa para sempre (o evento fica
      -- marcado como processado e nunca volta).
      PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
      -- Parcela ainda não criada: a criação consulta este evento no evento_inbox.
      PERFORM private.liberar_parcelas(e.evento_id, v_oc, v_gatilho);
    END IF;

    UPDATE public.evento_inbox SET processado_em = now() WHERE evento_id = e.evento_id;
    UPDATE public.evento_inbox_erros SET resolvido_em = now()
     WHERE evento_id = e.evento_id AND resolvido_em IS NULL;
    RETURN true;
  EXCEPTION WHEN others THEN
    -- Tudo do bloco foi desfeito; o evento fica guardado e a falha registrada.
    INSERT INTO public.evento_inbox_erros (evento_id, tipo, erro)
    VALUES (e.evento_id, e.tipo, left(SQLERRM, 2000))
    ON CONFLICT (evento_id) DO UPDATE
      SET erro = EXCLUDED.erro, tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(), resolvido_em = NULL;
    RETURN false;
  END;
END
$function$
