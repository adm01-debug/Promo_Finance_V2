-- A recusa de um aviso de Compras volta para o Supply [DDL]
--
-- Quem manda o aviso recebe "ok" mesmo quando o Finance o recusa, porque o aviso fica guardado: responder erro faria o
-- Supply repetir, e a segunda vez seria "já recebido". Compras então não sabe que precisa corrigir.
--
-- Agora o Finance publica `compra.aviso_recusado` (contrato v1 do kit): um quando recusa, outro se o motivo muda, outro
-- quando se resolve. A revisão sobe a cada um, e repetir a mesma recusa não publica nada. O texto é uma frase fixa por
-- motivo; o texto do erro, que pode citar outra conta, não sai do Finance.
--
-- Depende da 20261229190420 e de o Supply já receber este aviso.

DO $$
BEGIN
  IF to_regprocedure('private.assunto_do_aviso(jsonb, jsonb)') IS NULL THEN
    RAISE EXCEPTION 'A 20261229190420 precisa entrar antes desta';
  END IF;
END
$$;

-- 1. A situação de cada recusa, só para uso do banco -----------------------------------------------------
CREATE TABLE IF NOT EXISTS private.avisos_recusados (
  evento_id uuid PRIMARY KEY,
  tipo text NOT NULL,
  assunto text NOT NULL,
  ocorrido_em timestamptz NOT NULL,
  recebido_em timestamptz NOT NULL,
  revisao integer NOT NULL DEFAULT 1,
  motivo text NOT NULL,
  recusado_em timestamptz NOT NULL DEFAULT now(),
  resolvido_em timestamptz
);
CREATE INDEX IF NOT EXISTS avisos_recusados_abertos ON private.avisos_recusados (assunto, tipo) WHERE resolvido_em IS NULL;
REVOKE ALL ON private.avisos_recusados FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON TABLE private.avisos_recusados IS 'Uma linha por aviso do Supply recusado; a revisão é a do último compra.aviso_recusado publicado.';

-- 2. Do texto do erro para o código do contrato ----------------------------------------------------------
CREATE OR REPLACE FUNCTION private.motivo_da_recusa(p_erro text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN p_erro ~ 'de origem não aceita' THEN 'origem_nao_aceita'
    WHEN p_erro ~ 'DUPLICIDADE_DETECTADA' THEN 'conta_duplicada'
    WHEN p_erro ~ 'prioridade inválida' THEN 'prioridade_invalida'
    WHEN p_erro ~ 'empresa pagadora com CNPJ .* não está cadastrada' THEN 'empresa_pagadora_desconhecida'
    WHEN p_erro ~ 'parcelas somam ' THEN 'parcelas_nao_somam_o_total'
    WHEN p_erro ~ '(já está registrada com outro valor|já existe pedido de pagamento com|o pedido já está registrado com)' THEN 'ja_registrado_diferente'
    WHEN p_erro ~ '(parcelas \(aceito: 1 a 12\)|gatilho de parcela inválido|parcela sem número ou sem valor positivo|número de parcela repetido|numeração de parcelas)' THEN 'parcelas_invalidas'
    WHEN p_erro ~ 'quantidade_total e quantidade_final inválidas' THEN 'quantidade_invalida'
    WHEN p_erro ~ 'os itens não fecham' THEN 'itens_nao_fecham'
    WHEN p_erro ~ 'encerrada sem motivo' THEN 'sem_motivo'
    WHEN p_erro ~ 'encerrada fala de ' THEN 'quantidade_diferente_do_pagamento'
    WHEN p_erro ~ 'preço maior que o do pedido' THEN 'preco_maior_que_o_pedido'
    WHEN p_erro ~ 'compra já encerrada com' THEN 'ja_encerrada_diferente'
    WHEN p_erro ~ 'desfecho desconhecido' THEN 'desfecho_desconhecido'
    WHEN p_erro ~ 'desconto inválido' THEN 'desconto_invalido'
    WHEN p_erro ~ '^(pagamento\.solicitado|compra\.encerrada|ocorrencia\.resolvida)( da OC [0-9a-f-]+)? sem ' THEN 'dados_incompletos'
    ELSE 'erro_interno' END
$function$;

-- 3. A frase que Compras lê ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.texto_da_recusa(p_motivo text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT CASE p_motivo
    WHEN 'origem_nao_aceita' THEN 'O Financeiro não reconheceu a origem deste aviso. Avise o TI.'
    WHEN 'dados_incompletos' THEN 'Faltam dados neste aviso. Confira a compra e o fornecedor e envie de novo.'
    WHEN 'prioridade_invalida' THEN 'A prioridade do pagamento não é aceita pelo Financeiro. Escolha outra e envie de novo.'
    WHEN 'parcelas_invalidas' THEN 'As parcelas do pedido de pagamento têm erro. Confira número, valor e condição de cada uma e envie de novo.'
    WHEN 'parcelas_nao_somam_o_total' THEN 'As parcelas não somam o total da compra. Acerte os valores e envie de novo.'
    WHEN 'empresa_pagadora_desconhecida' THEN 'A empresa pagadora não está cadastrada no Financeiro. Peça o cadastro antes de enviar de novo.'
    WHEN 'ja_registrado_diferente' THEN 'O Financeiro já tem um pedido de pagamento desta compra com outros valores. Cancele o pedido e faça de novo.'
    WHEN 'conta_duplicada' THEN 'O Financeiro já tem uma conta igual a esta. Fale com o Financeiro antes de enviar de novo.'
    WHEN 'quantidade_invalida' THEN 'As quantidades do encerramento não são válidas. Confira o total e o que foi recebido.'
    WHEN 'itens_nao_fecham' THEN 'As quantidades dos itens não fecham com o total da compra. Confira e envie de novo.'
    WHEN 'sem_motivo' THEN 'O encerramento da compra foi enviado sem motivo. Informe o motivo e envie de novo.'
    WHEN 'quantidade_diferente_do_pagamento' THEN 'O encerramento fala de uma quantidade diferente da que está no pedido de pagamento. Confira a compra.'
    WHEN 'preco_maior_que_o_pedido' THEN 'O preço do encerramento é maior que o do pedido de pagamento. Confira a compra.'
    WHEN 'ja_encerrada_diferente' THEN 'O Financeiro já recebeu o encerramento desta compra com outros números. Fale com o Financeiro.'
    WHEN 'desfecho_desconhecido' THEN 'A solução escolhida para a ocorrência não é aceita pelo Financeiro. Escolha outra e envie de novo.'
    WHEN 'desconto_invalido' THEN 'O valor do desconto não é válido. Confira e envie de novo.'
    ELSE 'O Financeiro não conseguiu registrar este aviso. Avise o TI.' END
$function$;

-- 4. Publica a situação atual da recusa ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.publica_recusa(p_evento_id uuid, p_resolvido_por uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  r private.avisos_recusados%ROWTYPE;
  i public.evento_inbox%ROWTYPE;
BEGIN
  SELECT * INTO STRICT r FROM private.avisos_recusados x WHERE x.evento_id = p_evento_id;
  SELECT * INTO STRICT i FROM public.evento_inbox x WHERE x.evento_id = p_evento_id;
  PERFORM public.eventos_publicar('compra.aviso_recusado', 'finance',
    jsonb_strip_nulls(jsonb_build_object('aviso_id', r.evento_id, 'aviso_tipo', r.tipo, 'motivo', r.motivo, 'texto', private.texto_da_recusa(r.motivo),
      'recusado_em', r.recusado_em, 'revisao', r.revisao, 'resolvido_em', r.resolvido_em, 'resolvido_por_aviso_id', p_resolvido_por)),
    jsonb_strip_nulls(jsonb_build_object('supply_pedido_compra_id', private.oc_do_evento(i.ids, i.dados),
      'ocorrencia_id', CASE WHEN r.tipo = 'ocorrencia.resolvida' THEN NULLIF(btrim(i.dados ->> 'ocorrencia_id'), '') END)),
    format('aviso:%s:recusa:%s', r.evento_id, r.revisao), 1);
END
$function$;

CREATE OR REPLACE FUNCTION private.recusa_ao_supply()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  i public.evento_inbox%ROWTYPE;
  v_motivo text := private.motivo_da_recusa(NEW.erro);
  v_mudou uuid;
BEGIN
  SELECT * INTO i FROM public.evento_inbox x WHERE x.evento_id = NEW.evento_id;
  -- Sem a compra não há onde mostrar; aviso que não veio do Supply não é dele.
  IF private.oc_do_evento(i.ids, i.dados) IS NULL OR NOT COALESCE(i.origem, '') = ANY (ARRAY['supply', 'promo_supply']) THEN
    RETURN NULL;
  END IF;
  -- A mesma trava de quem processa a compra, como na 20261229190420.
  PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || private.oc_do_evento(i.ids, i.dados)::text, 0));
  -- Aviso velho que chega depois do certo, já aceito: não há o que corrigir.
  IF NEW.resolvido_em IS NULL AND EXISTS (
    SELECT 1 FROM public.evento_inbox o
     WHERE o.tipo = i.tipo AND o.processado_em IS NOT NULL AND private.oc_do_evento(o.ids, o.dados) = private.oc_do_evento(i.ids, i.dados)
       AND private.assunto_do_aviso(o.ids, o.dados) = private.assunto_do_aviso(i.ids, i.dados)
       AND (LEAST(o.ocorrido_em, o.recebido_em), o.recebido_em) > (LEAST(i.ocorrido_em, i.recebido_em), i.recebido_em)) THEN
    RETURN NULL;
  END IF;
  IF NEW.resolvido_em IS NOT NULL THEN
    UPDATE private.avisos_recusados x SET resolvido_em = now(), revisao = x.revisao + 1
     WHERE x.evento_id = NEW.evento_id AND x.resolvido_em IS NULL RETURNING x.evento_id INTO v_mudou;
  ELSE
    INSERT INTO private.avisos_recusados AS x (evento_id, tipo, assunto, ocorrido_em, recebido_em, motivo)
    VALUES (NEW.evento_id, NEW.tipo, private.assunto_do_aviso(i.ids, i.dados), LEAST(i.ocorrido_em, i.recebido_em), i.recebido_em, v_motivo)
    ON CONFLICT (evento_id) DO UPDATE SET revisao = x.revisao + 1, motivo = excluded.motivo, recusado_em = now(), resolvido_em = NULL
     WHERE x.motivo IS DISTINCT FROM excluded.motivo OR x.resolvido_em IS NOT NULL
    RETURNING x.evento_id INTO v_mudou;
  END IF;
  IF v_mudou IS NOT NULL THEN
    PERFORM private.publica_recusa(v_mudou);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'compra.aviso_recusado: recusa do aviso % não foi publicada: %', NEW.evento_id, SQLERRM;
  RETURN NULL;
END
$function$;

CREATE OR REPLACE FUNCTION private.recusa_superada_ao_supply()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  r record;
  v_oc uuid := private.oc_do_evento(NEW.ids, NEW.dados);
BEGIN
  IF v_oc IS NULL THEN
    RETURN NULL;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
  FOR r IN
    UPDATE private.avisos_recusados x SET resolvido_em = now(), revisao = x.revisao + 1
     WHERE x.tipo = NEW.tipo AND x.assunto = private.assunto_do_aviso(NEW.ids, NEW.dados) AND x.resolvido_em IS NULL
       AND x.evento_id <> NEW.evento_id AND (x.ocorrido_em, x.recebido_em) < (LEAST(NEW.ocorrido_em, NEW.recebido_em), NEW.recebido_em)
    RETURNING x.evento_id
  LOOP
    PERFORM private.publica_recusa(r.evento_id, NEW.evento_id);
  END LOOP;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'compra.aviso_recusado: recusa superada pelo aviso % não foi publicada: %', NEW.evento_id, SQLERRM;
  RETURN NULL;
END
$function$;

REVOKE ALL ON FUNCTION private.motivo_da_recusa(text), private.texto_da_recusa(text), private.publica_recusa(uuid, uuid), private.recusa_ao_supply(), private.recusa_superada_ao_supply()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS recusa_ao_supply ON public.evento_inbox_erros;
CREATE TRIGGER recusa_ao_supply
  AFTER INSERT OR UPDATE ON public.evento_inbox_erros
  FOR EACH ROW
  WHEN (NEW.tipo IN ('pagamento.solicitado', 'compra.encerrada', 'ocorrencia.resolvida'))
  EXECUTE FUNCTION private.recusa_ao_supply();

DROP TRIGGER IF EXISTS recusa_superada_ao_supply ON public.evento_inbox;
CREATE TRIGGER recusa_superada_ao_supply
  AFTER UPDATE OF processado_em ON public.evento_inbox
  FOR EACH ROW
  WHEN (OLD.processado_em IS NULL AND NEW.processado_em IS NOT NULL AND NEW.tipo IN ('pagamento.solicitado', 'compra.encerrada', 'ocorrencia.resolvida'))
  EXECUTE FUNCTION private.recusa_superada_ao_supply();

-- 5. O Supply passa a receber ----------------------------------------------------------------------------
UPDATE public.evento_destinos SET tipos = tipos || ARRAY['compra.aviso_recusado']
 WHERE nome = 'supply' AND NOT 'compra.aviso_recusado' = ANY (tipos);
