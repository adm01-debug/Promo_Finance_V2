-- Ajustes do saldo da compra e nome de quem pede o pagamento.
--
-- 1. No saldo do fabricado contam as peças aprovadas na triagem. A quantidade "liberada" é o que segue
--    para a personalização e não muda o que se deve ao fornecedor.
-- 2. Lote com mais peças aprovadas do que recebidas foi contado duas vezes: o saldo espera, com o motivo.
-- 3. Parcela liberada que volta a esperar perde a aprovação: quem aprova confere de novo.
-- 4. Compra encerrada que vale menos que a entrada ainda não paga: a entrada também baixa. Só o que já
--    saiu fica como valor a recuperar, e o Financeiro é avisado.
-- 5. Quem aprova vê o nome de quem pediu.

CREATE OR REPLACE FUNCTION private.saldo_retido(p_oc uuid, p_gatilho text, p_compra jsonb DEFAULT NULL::jsonb)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH avisos AS (
    -- O mesmo lote ou recebimento reenviado vale uma vez, na versão mais nova.
    SELECT DISTINCT ON (k.chave) i.ocorrido_em,
           CASE p_gatilho WHEN 'triagem_aprovada' THEN i.dados ->> 'liberacao' = 'total'
                          ELSE i.dados ->> 'com_divergencia' = 'false' END AS inteiro,
           CASE p_gatilho
             WHEN 'triagem_aprovada'
               THEN private.numero_ou_zero(i.dados ->> 'quantidade_aprovada')
             ELSE private.numero_ou_zero(i.dados ->> 'quantidade_recebida') END AS pecas,
           CASE WHEN p_gatilho = 'triagem_aprovada' THEN NULLIF(i.dados ->> 'estoki_lote_id', '') END AS lote,
           NULLIF(i.dados ->> 'triagem_origem_id', '') IS NULL AS primeira,
           private.numero_ou_zero(NULLIF(i.dados ->> 'quantidade_recebida', '')) AS recebidas
      FROM public.evento_inbox i,
           LATERAL (SELECT COALESCE(
             CASE p_gatilho WHEN 'triagem_aprovada'
               THEN COALESCE(i.dados ->> 'estoki_triagem_id', i.ids ->> 'estoki_triagem_id',
                             (i.dados ->> 'lote') || '|' || (i.dados ->> 'aprovado_em'))
               ELSE i.ids ->> 'estoki_recebimento_id' END, i.evento_id::text)) k(chave)
     WHERE private.gatilho_do_evento(i.tipo) = p_gatilho
       AND private.oc_do_evento(i.ids, i.dados) = p_oc
     ORDER BY k.chave, i.ocorrido_em DESC, i.recebido_em DESC
  ),
  -- A reposição entra com `triagem_origem_id`. Sem saber quanto chegou, duas primeiras triagens já é repetição.
  repetidas AS (
    SELECT lote FROM avisos WHERE lote IS NOT NULL GROUP BY lote
    HAVING sum(pecas) > COALESCE(max(recebidas) FILTER (WHERE primeira), max(recebidas),
                                 CASE WHEN count(*) FILTER (WHERE primeira) > 1 THEN 0 END)
  ),
  resumo AS (
    SELECT count(*) AS n, COALESCE(sum(pecas), 0) AS pecas,
           COALESCE((array_agg(inteiro ORDER BY ocorrido_em DESC))[1], false) AS ultimo_inteiro
      FROM avisos
  ),
  compra AS (
    SELECT q.quantidade, e.quantidade_final AS encerrada_com,
           -- Encerramento que chegou antes do pedido, falando de outra quantidade.
           COALESCE(q.quantidade, 0) > 0 AND e.quantidade_total <> q.quantidade AS divergente
      FROM (SELECT private.quantidade_da_compra(p_oc, p_compra) AS quantidade) q
      LEFT JOIN public.compras_encerradas e ON e.supply_pedido_compra_id = p_oc
  )
  SELECT CASE
    WHEN p_gatilho IS NULL OR p_gatilho NOT IN ('triagem_aprovada', 'recebimento_conferido') THEN NULL
    WHEN r.n = 0 THEN 'sem_aviso'
    WHEN c.divergente THEN 'encerramento_com_outra_quantidade'
    WHEN EXISTS (SELECT 1 FROM repetidas) THEN 'triagem_repetida'
    -- Encerrada por Compras: basta ter chegado e sido aprovado o que ela aceitou.
    WHEN c.encerrada_com IS NOT NULL
      THEN CASE WHEN r.pecas < c.encerrada_com THEN 'compra_incompleta' END
    -- Triagem: aprovou tudo o que foi comprado, o saldo sai, mesmo que o último lote tenha sido parcial.
    WHEN NOT r.ultimo_inteiro AND NOT (p_gatilho = 'triagem_aprovada' AND COALESCE(c.quantidade, 0) > 0 AND r.pecas >= c.quantidade)
      THEN CASE p_gatilho WHEN 'triagem_aprovada' THEN 'triagem_parcial' ELSE 'recebimento_com_divergencia' END
    WHEN COALESCE(c.quantidade, 0) <= 0 THEN 'quantidade_da_compra_nao_informada'
    WHEN r.pecas < c.quantidade THEN 'compra_incompleta'
  END
    FROM resumo r, compra c
$function$;

CREATE OR REPLACE FUNCTION private.liberar_parcelas(p_evento_id uuid, p_oc uuid, p_gatilho text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  r record;
  n integer := 0;
  v_retido text;
  c_motivos constant text[] := ARRAY['triagem_parcial', 'triagem_repetida', 'recebimento_com_divergencia',
                                     'quantidade_da_compra_nao_informada', 'compra_incompleta',
                                     'encerramento_com_outra_quantidade'];
BEGIN
  IF p_gatilho = 'compra_encerrada' THEN
    PERFORM private.encerrar_compra(p_evento_id, p_oc);
    RETURN private.liberar_parcelas(p_evento_id, p_oc, 'triagem_aprovada')
         + private.liberar_parcelas(p_evento_id, p_oc, 'recebimento_conferido');
  END IF;
  -- Ninguém paga enquanto a liberação muda. Mesma ordem do pagamento: a conta, depois a parcela.
  PERFORM 1 FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
    WHERE p.supply_pedido_compra_id = p_oc AND p.gatilho = p_gatilho ORDER BY p.parcela FOR UPDATE OF c;
  v_retido := private.saldo_retido(p_oc, p_gatilho);
  IF v_retido = 'sem_aviso' THEN
    RETURN 0;   -- só no encerramento: a mercadoria ainda não chegou
  END IF;
  -- O aviso foi corrigido e a compra deixou de estar completa: retém de novo o que não foi pago.
  IF v_retido IS NOT NULL THEN
    FOR r IN
      UPDATE public.pagamento_solicitado_parcelas p
         SET liberacao_status = 'aguardando_gatilho', liberada_em = NULL, liberada_por_evento_id = NULL
        FROM public.contas_pagar c
       WHERE c.id = p.conta_pagar_id AND p.supply_pedido_compra_id = p_oc AND p.gatilho = p_gatilho
         AND p.liberacao_status = 'liberada' AND private.saldo_ajustavel(p, c)
      RETURNING p.conta_pagar_id
    LOOP
      UPDATE public.contas_pagar c
         SET tags = array_append(array_remove(COALESCE(c.tags, '{}'), 'aguardando_' || p_gatilho), 'aguardando_' || p_gatilho),
             metadata = (COALESCE(c.metadata, '{}'::jsonb) - 'liberada_em' - 'liberada_por_evento_id')
                        || jsonb_build_object('liberacao', 'aguardando_gatilho', 'retida_de_novo_em', now(),
                                              'retida_por_evento_id', p_evento_id),
             aprovado_por = NULL
       WHERE c.id = r.conta_pagar_id;
      UPDATE public.solicitacoes_aprovacao s
         SET status = 'rejeitado', motivo_rejeicao = 'A compra deixou de estar completa: confira e aprove de novo quando o saldo voltar a ser liberado.'
       WHERE s.conta_pagar_id = r.conta_pagar_id AND s.status = 'aprovado';
    END LOOP;
  END IF;
  FOR r IN
    UPDATE public.pagamento_solicitado_parcelas p
       SET liberacao_status = CASE WHEN v_retido IS NULL THEN 'liberada' ELSE p.liberacao_status END,
           liberada_em = CASE WHEN v_retido IS NULL THEN now() END,
           liberada_por_evento_id = CASE WHEN v_retido IS NULL THEN p_evento_id END,
           pendencias = ARRAY(SELECT x FROM unnest(p.pendencias) x WHERE x <> ALL (c_motivos))
                        || CASE WHEN v_retido IS NULL THEN '{}'::text[] ELSE ARRAY[v_retido] END
     WHERE p.supply_pedido_compra_id = p_oc
       AND p.gatilho = p_gatilho
       AND p.liberacao_status = 'aguardando_gatilho'
       -- Parcela que o encerramento zerou: não há o que pagar.
       AND NOT EXISTS (SELECT 1 FROM public.contas_pagar c
                        WHERE c.id = p.conta_pagar_id AND c.status = 'cancelado'
                          AND c.metadata ? 'valor_antes_do_encerramento')
    RETURNING p.*
  LOOP
    IF v_retido IS NOT NULL THEN
      CONTINUE;
    END IF;
    n := n + 1;
    UPDATE public.contas_pagar c
       SET tags = array_remove(COALESCE(c.tags, '{}'), 'aguardando_' || r.gatilho),
           metadata = COALESCE(c.metadata, '{}'::jsonb)
                      || jsonb_build_object('liberacao', 'liberada', 'liberada_em', now(),
                                            'liberada_por_evento_id', p_evento_id)
     WHERE c.id = r.conta_pagar_id;
    PERFORM private.finance_fato_publicar(
      'conta_pagar.liberada', 'finance',
      jsonb_build_object('conta_pagar_id', r.conta_pagar_id, 'parcela', r.parcela,
                         'gatilho', r.gatilho, 'empresa_id', r.empresa_id,
                         'fornecedor_id', r.fornecedor_id),
      jsonb_build_object('supply_pedido_compra_id', r.supply_pedido_compra_id::text),
      'conta_pagar.liberada:' || r.parcela_chave
    );
  END LOOP;
  RETURN n;
END
$function$;

CREATE OR REPLACE FUNCTION private.saldo_ajustavel(p pagamento_solicitado_parcelas, c contas_pagar)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p.gatilho IN ('entrada', 'triagem_aprovada', 'recebimento_conferido')
     AND c.status IN ('pendente', 'vencido') AND COALESCE(c.valor_pago, 0) = 0
     AND NOT EXISTS (SELECT 1 FROM public.asaas_transfers t
                      WHERE t.conta_pagar_id = c.id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED'))
$function$;

CREATE OR REPLACE FUNCTION private.aplica_encerramento(p_oc uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  e public.compras_encerradas%ROWTYPE;
  r record;
  v_total numeric;
  v_empresa uuid;
  v_numero text;
  v_faltante numeric;
  v_resta numeric;
  v_nova numeric;
  v_recuperar numeric := 0;
BEGIN
  SELECT * INTO e FROM public.compras_encerradas x
   WHERE x.supply_pedido_compra_id = p_oc AND x.aplicada_em IS NULL FOR UPDATE;
  IF NOT FOUND OR e.quantidade_total <> COALESCE(NULLIF(private.quantidade_da_compra(p_oc), 0), e.quantidade_total) THEN
    RETURN;   -- quantidade diferente da do pedido: não mexe em valor; `saldo_retido` segura e diz por quê
  END IF;
  -- Ninguém paga enquanto o valor muda.
  PERFORM 1 FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
    WHERE p.supply_pedido_compra_id = p_oc ORDER BY p.parcela FOR UPDATE OF c;
  SELECT sum(p.valor_solicitado), (array_agg(p.empresa_id))[1], max(p.compra_numero),
         sum(p.valor_solicitado) FILTER (WHERE c.status <> 'cancelado' AND NOT private.saldo_ajustavel(p, c))
    INTO v_total, v_empresa, v_numero, v_resta
    FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
   WHERE p.supply_pedido_compra_id = p_oc;
  IF v_total IS NULL THEN
    RETURN;   -- o pedido de pagamento ainda não chegou; aplica quando as parcelas nascerem
  END IF;
  -- Sem preço informado, o unitário é o total dividido pela quantidade comprada.
  v_faltante := LEAST(v_total, round(COALESCE(e.valor_faltante,
    v_total / e.quantidade_total * (e.quantidade_total - e.quantidade_final)), 2));
  v_resta := v_total - v_faltante - COALESCE(v_resta, 0);

  FOR r IN
    SELECT p.*, c.valor AS conta_valor
      FROM public.pagamento_solicitado_parcelas p
      JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
     WHERE p.supply_pedido_compra_id = p_oc AND private.saldo_ajustavel(p, c)
     ORDER BY p.parcela
  LOOP
    v_nova := LEAST(r.valor_solicitado, GREATEST(v_resta, 0));
    v_resta := v_resta - v_nova;
    v_recuperar := v_recuperar + GREATEST(COALESCE(r.credito_abatido, 0) - v_nova, 0);
    v_nova := GREATEST(v_nova - COALESCE(r.credito_abatido, 0), 0);
    IF v_nova < r.conta_valor THEN
      UPDATE public.contas_pagar c
         SET valor = v_nova,
             status = CASE WHEN v_nova = 0 THEN 'cancelado' ELSE c.status END,
             metadata = COALESCE(c.metadata, '{}'::jsonb) || jsonb_build_object(
               'valor_antes_do_encerramento', r.conta_valor, 'compra_encerrada_evento_id', e.evento_id)
       WHERE c.id = r.conta_pagar_id;
    END IF;
  END LOOP;

  UPDATE public.compras_encerradas x
     SET empresa_id = v_empresa, compra_numero = COALESCE(x.compra_numero, v_numero),
         valor_total = v_total, valor_faltante = v_faltante, valor_a_pagar = v_total - v_faltante,
         valor_a_recuperar = v_recuperar + GREATEST(-v_resta, 0), aplicada_em = now()
   WHERE x.supply_pedido_compra_id = p_oc;

  v_recuperar := v_recuperar + GREATEST(-v_resta, 0);
  IF v_recuperar > 0 THEN
    INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
    SELECT u.user_id, v_empresa, 'compra_encerrada', 'Valor a recuperar do fornecedor',
           format('A compra %s foi encerrada com menos peças, e o que já saiu passa do devido em R$ %s.',
                  COALESCE(e.compra_numero, v_numero, ''), translate(to_char(v_recuperar, 'FM999,999,999,990.00'), ',.', '.,')),
           'alta', p_oc, 'compra', '/aprovacoes'
      FROM public.user_empresas u
     WHERE u.empresa_id = v_empresa AND u.ativo
       AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = u.user_id AND ur.role IN ('admin', 'financeiro') AND ur.is_active);
  END IF;
END
$function$;

-- Só o nome, e só para quem pode aprovar aquele pedido.
CREATE OR REPLACE FUNCTION public.quem_pediu_aprovacao(p_solicitacoes uuid[])
RETURNS TABLE (solicitacao_id uuid, nome text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT s.id, p.full_name
    FROM public.solicitacoes_aprovacao s
    JOIN public.contas_pagar c ON c.id = s.conta_pagar_id
    JOIN public.profiles p ON p.id = COALESCE(s.solicitado_por, s.user_id)
   WHERE s.id = ANY (p_solicitacoes)
     AND public.empresa_acessivel(c.empresa_id)
     AND NULLIF(btrim(p.full_name), '') IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento a
                  WHERE a.user_id = (SELECT auth.uid()) AND a.ativo
                    AND (a.papel <> 'analista_financeiro'
                         OR private.valor_para_alcada(c.id, c.valor) <= private.alcada_limite_analista()))
$function$;
REVOKE ALL ON FUNCTION public.quem_pediu_aprovacao(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quem_pediu_aprovacao(uuid[]) TO authenticated;
COMMENT ON FUNCTION public.quem_pediu_aprovacao(uuid[]) IS 'Nome de quem pediu cada aprovação, só para quem tem alçada naquele pedido.';
