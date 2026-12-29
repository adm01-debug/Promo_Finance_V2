-- Aviso de compra recusado vira alerta para o Financeiro [DDL]
--
-- Quando o Finance recusa um aviso de compra (por exemplo, pedido de pagamento reenviado com outro valor), quem
-- mandou recebe "ok", as parcelas não mudam, e o motivo fica só em `evento_inbox_erros`, que o Financeiro não vê.
--
-- Agora a recusa abre um alerta com a compra, o motivo e o que fazer. A mesma recusa não repete o alerta. Ele fecha
-- sozinho quando o aviso é aceito, ou quando é aceito outro, mais novo, sobre o mesmo assunto. Nenhuma conta, parcela
-- ou valor muda.
--
-- "Mais novo" é pela hora em que o fato aconteceu, e não pela chegada: os avisos chegam em qualquer ordem. Hora no
-- futuro, ou ausente, vale a da chegada (LEAST ignora nulo).

-- O assunto de um aviso: a compra e, quando houver, a ocorrência, a triagem ou o recebimento. Um aviso aceito só encerra
-- a recusa do mesmo tipo e do mesmo assunto.
CREATE OR REPLACE FUNCTION private.assunto_do_aviso(p_ids jsonb, p_dados jsonb)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT concat_ws('|', private.oc_do_evento(p_ids, p_dados),
                   COALESCE(p_dados ->> 'ocorrencia_id', p_dados ->> 'estoki_triagem_id', p_ids ->> 'estoki_recebimento_id', p_dados ->> 'estoki_recebimento_id'))
$function$;

CREATE OR REPLACE FUNCTION private.avisa_recusa_de_compra()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  i public.evento_inbox%ROWTYPE;
  v_oc uuid;
  v_empresa uuid;
  v_compra text;
  v_mensagem text;
BEGIN
  -- Só fecha o alerta que já existe: aviso aceito, ou recusado agora por outro motivo.
  UPDATE public.alertas SET lido = true, status = 'resolvido'
   WHERE tipo = 'aviso_recusado' AND metadata ->> 'evento_id' = NEW.evento_id::text AND status IS DISTINCT FROM 'resolvido'
     AND (NEW.resolvido_em IS NOT NULL OR metadata ->> 'motivo' IS DISTINCT FROM NEW.erro);
  IF NEW.resolvido_em IS NOT NULL
     OR EXISTS (SELECT 1 FROM public.alertas a WHERE a.tipo = 'aviso_recusado' AND a.metadata ->> 'evento_id' = NEW.evento_id::text AND a.status IS DISTINCT FROM 'resolvido') THEN
    RETURN NULL;
  END IF;

  SELECT * INTO i FROM public.evento_inbox x WHERE x.evento_id = NEW.evento_id;
  v_oc := private.oc_do_evento(i.ids, i.dados);
  -- A mesma trava de quem processa a compra: a recusa solta a dela ao se desfazer. Sem retomar, o aviso certo e o errado
  -- que chegam juntos não se veem, e o alerta ficaria aberto sem motivo. Outra trava aqui daria espera cruzada.
  IF v_oc IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
  END IF;
  -- Aviso velho que chega depois do certo, já aceito: não há o que corrigir.
  IF v_oc IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.evento_inbox o
     WHERE o.tipo = i.tipo AND o.processado_em IS NOT NULL AND private.oc_do_evento(o.ids, o.dados) = v_oc
       AND private.assunto_do_aviso(o.ids, o.dados) = private.assunto_do_aviso(i.ids, i.dados)
       AND (LEAST(o.ocorrido_em, o.recebido_em), o.recebido_em) > (LEAST(i.ocorrido_em, i.recebido_em), i.recebido_em)) THEN
    RETURN NULL;
  END IF;
  SELECT (array_agg(p.empresa_id))[1], max(p.compra_numero) INTO v_empresa, v_compra
    FROM public.pagamento_solicitado_parcelas p WHERE p.supply_pedido_compra_id = v_oc;
  v_compra := COALESCE(v_compra, NULLIF(btrim(i.dados #>> '{compra,numero}'), ''), NULLIF(btrim(i.dados ->> 'compra_numero'), ''), v_oc::text, 'sem número');
  -- Primeiro pedido recusado: a compra ainda não existe aqui. Vale a empresa pagadora do próprio aviso.
  IF v_empresa IS NULL AND NULLIF(i.dados #>> '{empresa_pagadora,cnpj}', '') IS NOT NULL THEN
    SELECT e.id INTO v_empresa FROM public.empresas e
     WHERE regexp_replace(COALESCE(e.cnpj, ''), '\D', '', 'g') = regexp_replace(i.dados #>> '{empresa_pagadora,cnpj}', '\D', '', 'g')
     ORDER BY e.id LIMIT 1;
  END IF;

  v_mensagem := format('Compra %s: %s Motivo: %s. %s', v_compra,
    CASE NEW.tipo
      WHEN 'pagamento.solicitado' THEN 'o pedido de pagamento mandado por Compras não foi aceito.'
      WHEN 'compra.encerrada' THEN 'o encerramento da compra não foi aceito.'
      WHEN 'ocorrencia.aberta' THEN 'a ocorrência aberta pelo Estoque não foi aceita.'
      WHEN 'ocorrencia.resolvida' THEN 'a solução da ocorrência, mandada por Compras, não foi aceita.'
      WHEN 'triagem.ok' THEN 'a triagem do Estoque não foi aceita.'
      WHEN 'recebimento.conferido' THEN 'o recebimento conferido pelo Estoque não foi aceito.'
      ELSE 'a liberação da coleta não foi aceita.' END,
    rtrim(left(NEW.erro, 400), '. '),
    CASE WHEN NEW.tipo = 'pagamento.solicitado' THEN 'As parcelas continuam como estavam. Peça a Compras para corrigir e mandar o pedido de novo.'
         WHEN NEW.tipo IN ('ocorrencia.aberta', 'triagem.ok', 'recebimento.conferido') THEN 'Confira com o Estoque antes de pagar o saldo.'
         ELSE 'Confira com Compras antes de pagar o saldo.' END);

  -- Sem empresa conhecida, avisa todo o Financeiro: melhor do que ninguém saber.
  INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url, metadata)
  SELECT DISTINCT u.user_id, v_empresa, 'aviso_recusado', 'Aviso de compra recusado', v_mensagem, 'alta', v_oc, 'compra', '/contas-pagar',
         jsonb_build_object('evento_id', NEW.evento_id, 'tipo', NEW.tipo, 'motivo', NEW.erro, 'assunto', private.assunto_do_aviso(i.ids, i.dados),
                            'ocorrido_em', LEAST(i.ocorrido_em, i.recebido_em), 'recebido_em', i.recebido_em)
    FROM public.user_empresas u
   WHERE (v_empresa IS NULL OR u.empresa_id = v_empresa) AND u.ativo
     AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.user_id AND r.role IN ('admin', 'financeiro') AND r.is_active);
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- O registro da recusa vale mais que o alerta: falha aqui não pode desfazê-lo.
  RAISE WARNING 'aviso_recusado: alerta do aviso % não saiu: %', NEW.evento_id, SQLERRM;
  RETURN NULL;
END
$function$;

-- Compras corrigiu e mandou outro aviso, com outro código: aceito o mais novo, a recusa do antigo perde o motivo.
CREATE OR REPLACE FUNCTION private.recusa_superada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_oc uuid := private.oc_do_evento(NEW.ids, NEW.dados);
BEGIN
  IF v_oc IS NULL THEN
    RETURN NULL;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
  UPDATE public.alertas SET lido = true, status = 'resolvido'
   WHERE tipo = 'aviso_recusado' AND status IS DISTINCT FROM 'resolvido' AND metadata ->> 'tipo' = NEW.tipo
     AND metadata ->> 'assunto' = private.assunto_do_aviso(NEW.ids, NEW.dados)
     AND ((metadata ->> 'ocorrido_em')::timestamptz, (metadata ->> 'recebido_em')::timestamptz) < (LEAST(NEW.ocorrido_em, NEW.recebido_em), NEW.recebido_em);
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Aceitar o aviso vale mais que fechar o alerta.
  RAISE WARNING 'aviso_recusado: alerta superado pelo aviso % não fechou: %', NEW.evento_id, SQLERRM;
  RETURN NULL;
END
$function$;

REVOKE ALL ON FUNCTION private.avisa_recusa_de_compra(), private.recusa_superada(), private.assunto_do_aviso(jsonb, jsonb) FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS avisa_recusa_de_compra ON public.evento_inbox_erros;
CREATE TRIGGER avisa_recusa_de_compra
  AFTER INSERT OR UPDATE ON public.evento_inbox_erros
  FOR EACH ROW
  WHEN (NEW.tipo IN ('pagamento.solicitado', 'compra.encerrada', 'ocorrencia.aberta', 'ocorrencia.resolvida', 'triagem.ok', 'recebimento.conferido', 'compra.coleta_autorizada'))
  EXECUTE FUNCTION private.avisa_recusa_de_compra();

DROP TRIGGER IF EXISTS recusa_superada ON public.evento_inbox;
CREATE TRIGGER recusa_superada
  AFTER UPDATE OF processado_em ON public.evento_inbox
  FOR EACH ROW
  WHEN (OLD.processado_em IS NULL AND NEW.processado_em IS NOT NULL
        AND NEW.tipo IN ('pagamento.solicitado', 'compra.encerrada', 'ocorrencia.aberta', 'ocorrencia.resolvida', 'triagem.ok', 'recebimento.conferido', 'compra.coleta_autorizada'))
  EXECUTE FUNCTION private.recusa_superada();
