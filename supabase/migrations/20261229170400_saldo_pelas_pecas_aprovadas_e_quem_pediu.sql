-- Ajustes do saldo da compra e nome de quem pede o pagamento.
--
-- 1. No saldo do fabricado contam as peças aprovadas na triagem. A quantidade "liberada" é o que segue
--    para a personalização e não muda o que se deve ao fornecedor.
-- 2. Lote com mais peças aprovadas do que recebidas foi contado duas vezes: o saldo espera, com o motivo.
-- 3. Parcela liberada que volta a esperar perde a aprovação: quem aprova confere de novo.
-- 4. Compra encerrada com menos peças: a entrada também baixa, até o que já saiu dela. Só o que passou
--    do devido fica como valor a recuperar, e o Financeiro é avisado. PIX que falha e pagamento
--    desfeito refazem a conta.
-- 5. Nenhum pagamento passa do devido na compra encerrada: PIX, manual, em lote ou depois de desfeito.
-- 6. Quem aprova vê o nome de quem pediu.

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
                                              'retida_por_evento_id', p_evento_id)
       WHERE c.id = r.conta_pagar_id;
      UPDATE public.solicitacoes_aprovacao s
         SET status = 'rejeitado', aprovado_por = NULL,   -- ninguém recusou; quem assinou segue em aprovacao_assinaturas
             motivo_rejeicao = 'A compra deixou de estar completa: confira e aprove de novo quando o saldo voltar a ser liberado.'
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

-- O que já saiu de uma conta: o que está pago e o PIX que ainda não falhou, sem contar duas vezes o PIX
-- que o pagamento já registrou.
CREATE OR REPLACE FUNCTION private.ja_saiu(p_conta_pagar_id uuid, p_pago numeric, p_menos uuid DEFAULT NULL)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT GREATEST(COALESCE(p_pago, 0) + COALESCE(sum(t.valor) FILTER (WHERE t.status IS DISTINCT FROM 'DONE'), 0),
                  COALESCE(sum(t.valor), 0))
    FROM public.asaas_transfers t
   WHERE t.conta_pagar_id = p_conta_pagar_id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED')
     AND t.id IS DISTINCT FROM p_menos
$function$;

-- Conta paga em parte também se ajusta e volta a esperar no que falta. Com PIX a caminho, não.
CREATE OR REPLACE FUNCTION private.saldo_ajustavel(p public.pagamento_solicitado_parcelas, c public.contas_pagar)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p.gatilho IN ('entrada', 'triagem_aprovada', 'recebimento_conferido')
     AND c.status IN ('pendente', 'vencido', 'parcial')
     AND private.ja_saiu(c.id, c.valor_pago) <= COALESCE(c.valor_pago, 0)
$function$;

-- Pode rodar de novo: o valor só baixa, e o aviso só sai quando há mais a recuperar.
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
  v_conta numeric;
  v_recuperar numeric := 0;
BEGIN
  -- Ninguém paga enquanto o valor muda. A conta primeiro, depois o encerramento: a mesma ordem do pagamento.
  PERFORM 1 FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
    WHERE p.supply_pedido_compra_id = p_oc ORDER BY p.parcela FOR UPDATE OF c;
  SELECT * INTO e FROM public.compras_encerradas x WHERE x.supply_pedido_compra_id = p_oc FOR UPDATE;
  IF NOT FOUND OR e.quantidade_total <> COALESCE(NULLIF(private.quantidade_da_compra(p_oc), 0), e.quantidade_total) THEN
    RETURN;   -- quantidade diferente da do pedido: não mexe em valor; `saldo_retido` segura e diz por quê
  END IF;
  SELECT sum(p.valor_solicitado), (array_agg(p.empresa_id))[1], max(p.compra_numero),
         sum(LEAST(p.valor_solicitado, c.valor + COALESCE(p.credito_abatido, 0)))
           FILTER (WHERE c.status <> 'cancelado' AND NOT private.saldo_ajustavel(p, c))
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
    SELECT p.*, c.valor AS conta_valor, COALESCE(c.valor_pago, 0) AS conta_paga
      FROM public.pagamento_solicitado_parcelas p
      JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
     WHERE p.supply_pedido_compra_id = p_oc
       AND (private.saldo_ajustavel(p, c) OR (c.status = 'cancelado' AND c.metadata ? 'valor_antes_do_encerramento'))
     ORDER BY p.parcela
  LOOP
    v_nova := LEAST(r.valor_solicitado, GREATEST(v_resta, 0));
    v_resta := v_resta - v_nova;
    v_conta := GREATEST(v_nova - COALESCE(r.credito_abatido, 0), r.conta_paga);
    v_recuperar := v_recuperar + GREATEST(v_conta + COALESCE(r.credito_abatido, 0) - v_nova, 0);
    IF v_conta < r.conta_valor THEN
      UPDATE public.contas_pagar c
         SET valor = v_conta,
             status = CASE WHEN v_conta = 0 THEN 'cancelado' ELSE c.status END,
             metadata = COALESCE(c.metadata, '{}'::jsonb) || jsonb_build_object(
               'valor_antes_do_encerramento', COALESCE((c.metadata ->> 'valor_antes_do_encerramento')::numeric, r.conta_valor),
               'compra_encerrada_evento_id', e.evento_id)
       WHERE c.id = r.conta_pagar_id;
      -- Já saiu tudo o que era devido nela: a conta fecha. Sem aprovação valendo, fica como parcial, sem nada a pagar.
      IF v_conta > 0 AND v_conta <= r.conta_paga THEN
        BEGIN
          UPDATE public.contas_pagar c SET status = 'pago' WHERE c.id = r.conta_pagar_id;
        EXCEPTION WHEN insufficient_privilege THEN
          NULL;
        END;
      END IF;
    END IF;
  END LOOP;

  v_recuperar := v_recuperar + GREATEST(-v_resta, 0);
  UPDATE public.compras_encerradas x
     SET empresa_id = v_empresa, compra_numero = COALESCE(x.compra_numero, v_numero),
         valor_total = v_total, valor_faltante = v_faltante, valor_a_pagar = v_total - v_faltante,
         valor_a_recuperar = v_recuperar, aplicada_em = COALESCE(x.aplicada_em, now())
   WHERE x.supply_pedido_compra_id = p_oc;

  IF v_recuperar > COALESCE(e.valor_a_recuperar, 0) THEN
    INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
    SELECT u.user_id, v_empresa, 'compra_encerrada', 'Valor a recuperar do fornecedor',
           format('A compra %s foi encerrada com menos peças, e o que já saiu, contando PIX a caminho, passa do devido em R$ %s.',
                  COALESCE(e.compra_numero, v_numero, ''), translate(to_char(v_recuperar, 'FM999,999,999,990.00'), ',.', '.,')),
           'alta', p_oc, 'compra', '/aprovacoes'
      FROM public.user_empresas u
     WHERE u.empresa_id = v_empresa AND u.ativo
       AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = u.user_id AND ur.role IN ('admin', 'financeiro') AND ur.is_active);
  END IF;
END
$function$;

-- PIX que falhou ou pagamento desfeito: a conta da compra encerrada é refeita.
CREATE OR REPLACE FUNCTION private.refaz_encerramento()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_oc uuid;
BEGIN
  SELECT p.supply_pedido_compra_id INTO v_oc
    FROM public.pagamento_solicitado_parcelas p
    JOIN public.compras_encerradas x ON x.supply_pedido_compra_id = p.supply_pedido_compra_id AND x.aplicada_em IS NOT NULL
   WHERE p.conta_pagar_id = CASE TG_TABLE_NAME WHEN 'asaas_transfers' THEN (to_jsonb(NEW) ->> 'conta_pagar_id')::uuid ELSE NEW.id END;
  IF FOUND THEN
    PERFORM private.aplica_encerramento(v_oc);
  END IF;
  RETURN NULL;
END
$function$;
DROP TRIGGER IF EXISTS trg_transferencia_refaz_encerramento ON public.asaas_transfers;
CREATE TRIGGER trg_transferencia_refaz_encerramento AFTER UPDATE OF status ON public.asaas_transfers
  FOR EACH ROW WHEN (NEW.status IN ('FAILED', 'CANCELLED') AND NEW.status IS DISTINCT FROM OLD.status)
  EXECUTE FUNCTION private.refaz_encerramento();
DROP TRIGGER IF EXISTS trg_pagamento_desfeito_refaz_encerramento ON public.contas_pagar;
CREATE TRIGGER trg_pagamento_desfeito_refaz_encerramento AFTER UPDATE OF valor_pago ON public.contas_pagar
  FOR EACH ROW WHEN (COALESCE(NEW.valor_pago, 0) < COALESCE(OLD.valor_pago, 0))
  EXECUTE FUNCTION private.refaz_encerramento();

-- A conferência única: o que já saiu na compra mais este valor não passa do devido.
CREATE OR REPLACE FUNCTION private.confere_devido_da_compra(p_conta_pagar_id uuid, p_total_da_conta numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_oc uuid;
  v_devido numeric;
  v_outras numeric;
BEGIN
  SELECT x.supply_pedido_compra_id, x.valor_a_pagar INTO v_oc, v_devido
    FROM public.pagamento_solicitado_parcelas p
    JOIN public.compras_encerradas x ON x.supply_pedido_compra_id = p.supply_pedido_compra_id
   WHERE p.conta_pagar_id = p_conta_pagar_id AND x.aplicada_em IS NOT NULL
     FOR UPDATE OF x;   -- duas parcelas da mesma compra não pagam ao mesmo tempo
  IF NOT FOUND THEN
    RETURN;
  END IF;
  SELECT COALESCE(sum(COALESCE(p.credito_abatido, 0) + CASE WHEN c.id = p_conta_pagar_id THEN 0
           ELSE private.ja_saiu(c.id, GREATEST(COALESCE(c.valor_pago, 0), CASE WHEN c.status = 'pago' THEN c.valor ELSE 0 END)) END), 0)
    INTO v_outras
    FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
   WHERE p.supply_pedido_compra_id = v_oc;
  IF v_outras + p_total_da_conta > v_devido + 0.01 THEN
    RAISE EXCEPTION 'Este pagamento passa do devido: a compra foi encerrada com menos peças'
      USING ERRCODE = '42501',
            HINT = format('Nesta conta ainda cabem R$ %s.', translate(to_char(GREATEST(v_devido - v_outras, 0), 'FM999,999,999,990.00'), ',.', '.,'));
  END IF;
END
$function$;

CREATE OR REPLACE FUNCTION private.pagamento_dentro_do_devido()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_antes numeric;
  v_depois numeric;
BEGIN
  IF TG_TABLE_NAME = 'asaas_transfers' THEN
    IF NEW.conta_pagar_id IS NOT NULL AND COALESCE(NEW.status, '') NOT IN ('FAILED', 'CANCELLED') THEN
      SELECT private.ja_saiu(c.id, c.valor_pago, NEW.id) INTO v_antes FROM public.contas_pagar c WHERE c.id = NEW.conta_pagar_id;
      PERFORM private.confere_devido_da_compra(NEW.conta_pagar_id, COALESCE(v_antes, 0) + NEW.valor);
    END IF;
    RETURN NEW;
  END IF;
  v_antes := GREATEST(COALESCE(OLD.valor_pago, 0), CASE WHEN OLD.status = 'pago' THEN OLD.valor ELSE 0 END);
  v_depois := GREATEST(COALESCE(NEW.valor_pago, 0), CASE WHEN NEW.status = 'pago' THEN NEW.valor ELSE 0 END);
  -- Lançar no caixa um PIX que o banco já confirmou só registra o que aconteceu.
  IF v_depois > v_antes
     AND v_depois > COALESCE((SELECT sum(t.valor) FROM public.asaas_transfers t WHERE t.conta_pagar_id = NEW.id AND t.status = 'DONE'), 0) + 0.01 THEN
    PERFORM private.confere_devido_da_compra(NEW.id, private.ja_saiu(NEW.id, v_depois));
  END IF;
  RETURN NEW;
END
$function$;
DROP TRIGGER IF EXISTS trg_transferencia_dentro_do_devido ON public.asaas_transfers;
CREATE TRIGGER trg_transferencia_dentro_do_devido BEFORE INSERT ON public.asaas_transfers
  FOR EACH ROW EXECUTE FUNCTION private.pagamento_dentro_do_devido();
DROP TRIGGER IF EXISTS trg_contas_pagar_dentro_do_devido ON public.contas_pagar;
CREATE TRIGGER trg_contas_pagar_dentro_do_devido BEFORE UPDATE OF status, valor_pago ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION private.pagamento_dentro_do_devido();
REVOKE ALL ON FUNCTION private.ja_saiu(uuid, numeric, uuid), private.refaz_encerramento(), private.confere_devido_da_compra(uuid, numeric),
  private.pagamento_dentro_do_devido() FROM PUBLIC, anon, authenticated;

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
     AND public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
     AND private.aprovador_na_alcada((SELECT auth.uid()), private.valor_para_alcada(c.id, c.valor))
$function$;
REVOKE ALL ON FUNCTION public.quem_pediu_aprovacao(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quem_pediu_aprovacao(uuid[]) TO authenticated;
COMMENT ON FUNCTION public.quem_pediu_aprovacao(uuid[]) IS 'Nome de quem pediu cada aprovação, só para quem tem alçada naquele pedido.';
