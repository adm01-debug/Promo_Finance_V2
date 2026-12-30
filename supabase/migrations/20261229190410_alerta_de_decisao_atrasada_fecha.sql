-- O alerta "Ocorrência corrigida depois da decisão" fecha sozinho [DDL]
--
-- Os avisos chegam em qualquer ordem. Quando a decisão de Compras chega antes da correção do Estoque que ela já
-- considerou, o Financeiro recebe "O saldo espera uma nova decisão". A correção chega em seguida, o saldo é
-- liberado, e o alerta continuava aberto, pedindo o que ninguém precisa mais fazer.
--
-- Muda só o alerta: nenhuma conta, parcela ou valor. Depende da 20261229190300.

DO $$
BEGIN
  IF to_regprocedure('private.ocorrencias_da_compra(uuid)') IS NULL THEN
    RAISE EXCEPTION 'A 20261229190300 precisa entrar antes desta';
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION private.processa_ocorrencia(p_evento_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  i public.evento_inbox%ROWTYPE;
  v_oc uuid;
  v_n integer;
  v_empresa uuid;
  v_numero text;
  v_paga boolean;
  o record;
BEGIN
  SELECT * INTO i FROM public.evento_inbox x WHERE x.evento_id = p_evento_id;
  v_oc := private.oc_do_evento(i.ids, i.dados);
  IF v_oc IS NULL OR NULLIF(btrim(i.dados ->> 'ocorrencia_id'), '') IS NULL THEN
    RAISE EXCEPTION '% sem a compra ou sem a ocorrência', i.tipo;
  END IF;
  IF NOT COALESCE(i.origem, '') = ANY (CASE i.tipo WHEN 'ocorrencia.aberta' THEN ARRAY['estoki', 'promo_estoki'] ELSE ARRAY['supply', 'promo_supply'] END) THEN
    RAISE EXCEPTION '% de origem não aceita: %', i.tipo, COALESCE(i.origem, '(vazia)');
  END IF;
  IF i.tipo = 'ocorrencia.resolvida' THEN
    IF COALESCE(i.dados ->> 'desfecho', '') NOT IN ('reposicao', 'abatimento', 'conserto_cobrado', 'devolucao', 'aceito_sem_ajuste') THEN
      RAISE EXCEPTION 'ocorrencia.resolvida com desfecho desconhecido: %', COALESCE(i.dados ->> 'desfecho', '(vazio)');
    END IF;
    IF i.dados ->> 'valor_abatimento' IS NOT NULL AND i.dados ->> 'valor_abatimento' !~ '^[0-9]+([.][0-9]+)?$' THEN
      RAISE EXCEPTION 'ocorrencia.resolvida com desconto inválido: %', i.dados ->> 'valor_abatimento';
    END IF;
    IF NOT COALESCE(pg_input_is_valid(i.dados ->> 'resolvida_em', 'timestamptz'), false) THEN
      RAISE EXCEPTION 'ocorrencia.resolvida sem a data da resolução';
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
  -- Reprocessado: a falha anterior deixa de valer antes da conta. Se falhar de novo, isto se desfaz junto.
  UPDATE public.evento_inbox_erros SET resolvido_em = now() WHERE evento_id = p_evento_id AND resolvido_em IS NULL;
  PERFORM private.aplica_encerramento(v_oc);
  v_n := private.liberar_parcelas(p_evento_id, v_oc, 'triagem_aprovada') + private.liberar_parcelas(p_evento_id, v_oc, 'recebimento_conferido')
         + private.liberar_parcelas(p_evento_id, v_oc, 'coleta_liberada');

  SELECT * INTO o FROM private.ocorrencias_da_compra(v_oc) x WHERE x.ocorrencia_id = i.dados ->> 'ocorrencia_id';
  SELECT (array_agg(p.empresa_id))[1], max(p.compra_numero),
         bool_or(p.gatilho IN ('triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') AND private.ja_saiu(c.id, c.valor_pago) > 0)
    INTO v_empresa, v_numero, v_paga
    FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id WHERE p.supply_pedido_compra_id = v_oc;
  IF v_paga AND o.aberta AND i.tipo = 'ocorrencia.aberta' THEN
    PERFORM private.avisa_financeiro(v_empresa, v_oc, 'ocorrencia', 'Ocorrência em compra já paga',
      format('Abriu uma ocorrência na compra %s, e o saldo já saiu. Combine com Compras a devolução ou o desconto.', COALESCE(v_numero, '')));
  ELSIF v_empresa IS NOT NULL AND o.aberta AND i.tipo = 'ocorrencia.aberta' AND COALESCE(private.numero_ou_zero(i.dados ->> 'quantidade_divergente'), 0) = 0 THEN
    PERFORM private.avisa_financeiro(v_empresa, v_oc, 'ocorrencia', 'Ocorrência sem a quantidade',
      format('O Estoque abriu uma ocorrência na compra %s sem dizer quantas peças. O saldo inteiro espera Compras resolver.', COALESCE(v_numero, '')));
  ELSIF v_empresa IS NOT NULL AND o.aberta AND i.tipo = 'ocorrencia.resolvida' THEN
    PERFORM private.avisa_financeiro(v_empresa, v_oc, 'ocorrencia', 'Ocorrência corrigida depois da decisão',
      format('Compras resolveu a ocorrência da compra %s sem ver a última correção do Estoque. O saldo espera uma nova decisão.', COALESCE(v_numero, '')));
  ELSIF v_empresa IS NOT NULL AND o.sem_valor AND i.tipo = 'ocorrencia.resolvida' THEN
    PERFORM private.avisa_financeiro(v_empresa, v_oc, 'ocorrencia', 'Falta o valor do desconto',
      format('A ocorrência da compra %s foi resolvida com desconto, mas sem o valor. O saldo espera Compras informar.', COALESCE(v_numero, '')));
  END IF;
  -- Chegou a correção que a decisão já considerava, ou veio decisão nova: o pedido de nova decisão perde o motivo.
  -- Fica enquanto houver, na compra, ocorrência já decidida que continua aberta.
  IF NOT EXISTS (
    SELECT 1 FROM private.ocorrencias_da_compra(v_oc) x
     WHERE x.aberta AND EXISTS (
       SELECT 1 FROM public.evento_inbox r
        WHERE r.tipo = 'ocorrencia.resolvida' AND r.dados ->> 'ocorrencia_id' = x.ocorrencia_id AND private.oc_do_evento(r.ids, r.dados) = v_oc)) THEN
    UPDATE public.alertas SET lido = true, status = 'resolvido'
     WHERE entidade_id::text = v_oc::text AND tipo = 'ocorrencia' AND titulo = 'Ocorrência corrigida depois da decisão' AND status IS DISTINCT FROM 'resolvido';
  END IF;
  RETURN jsonb_build_object('aberta', o.aberta, 'parcelas_liberadas', v_n);
END
$function$;

REVOKE ALL ON FUNCTION private.processa_ocorrencia(uuid) FROM PUBLIC, anon, authenticated;
