-- Ocorrência da compra: aberta segura o saldo, resolvida solta (E708).
--
-- O Estoki avisa quando abre (`ocorrencia.aberta`) e o Supply quando resolve (`ocorrencia.resolvida`).
-- Entre os dois, o saldo espera, mesmo com todas as peças aprovadas. Com mais de uma ocorrência, só
-- solta quando não restar nenhuma. O desconto que Compras definiu sai das parcelas ainda não pagas, da
-- última para a primeira; o que não couber vira valor a recuperar. Vale o desconto mais novo de cada
-- ocorrência: se ele diminui, a parcela ainda não paga volta a subir, até o valor que tinha.
-- Também: compra encerrada com zero peças não deve nada, nem o frete; e pedido já registrado não muda
-- de valor nem de quantidade por reenvio.

-- 1. O que se deve em cada compra ajustada ----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.compras_ajustes (
  supply_pedido_compra_id uuid PRIMARY KEY,
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  compra_numero text,
  valor_total numeric NOT NULL,
  valor_faltante numeric NOT NULL DEFAULT 0,
  valor_abatido numeric NOT NULL DEFAULT 0,
  valor_a_pagar numeric NOT NULL,
  valor_a_recuperar numeric NOT NULL DEFAULT 0,
  valor_a_completar numeric NOT NULL DEFAULT 0,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.compras_ajustes IS 'Quanto se deve na compra encerrada com menos peças ou com desconto de ocorrência. Escrita só pelo banco.';
CREATE INDEX IF NOT EXISTS compras_ajustes_empresa ON public.compras_ajustes (empresa_id, atualizado_em DESC);
ALTER TABLE public.compras_ajustes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.compras_ajustes FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.compras_ajustes TO authenticated, service_role;
DROP POLICY IF EXISTS compras_ajustes_ler ON public.compras_ajustes;
CREATE POLICY compras_ajustes_ler ON public.compras_ajustes FOR SELECT TO authenticated
  USING (public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[]) AND public.empresa_acessivel(empresa_id));
INSERT INTO public.compras_ajustes (supply_pedido_compra_id, empresa_id, compra_numero, valor_total, valor_faltante, valor_a_pagar, valor_a_recuperar, atualizado_em)
SELECT e.supply_pedido_compra_id, e.empresa_id, e.compra_numero, e.valor_total, COALESCE(e.valor_faltante, 0), e.valor_a_pagar, e.valor_a_recuperar, e.aplicada_em
  FROM public.compras_encerradas e WHERE e.aplicada_em IS NOT NULL AND e.empresa_id IS NOT NULL AND e.valor_total IS NOT NULL
ON CONFLICT DO NOTHING;
-- O valor de cada parcela também só muda pelos avisos: a API lê, e quem grava são as funções do banco.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.pagamento_solicitado_parcelas FROM anon, authenticated, service_role;

-- 2. As ocorrências de uma compra, em qualquer ordem de chegada -------------------------------------------------
-- Aberta: o último aviso de abertura é mais novo que o último de resolução. Sem quantidade, ou com zero, segura igual.
-- Também aberta quando Compras resolveu sem ver a última correção do Estoque: a resolução diz a quantidade que
-- considerou (`quantidade_considerada`), e ela não é a da abertura mais nova. Resolução que não diz: reabre a abertura
-- que chegou depois dela com quantidade diferente da última já recebida. Uma abertura só, mesmo atrasada, não reabre;
-- nem a mais velha que chega depois da mais nova.
CREATE OR REPLACE FUNCTION private.ocorrencias_da_compra(p_oc uuid)
RETURNS TABLE (ocorrencia_id text, aberta boolean, sem_valor boolean, espera_encerramento boolean, abatido numeric, aberta_em timestamptz)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH avisos AS (
    SELECT i.tipo, i.dados ->> 'ocorrencia_id' AS id, i.ocorrido_em, i.recebido_em, i.dados ->> 'desfecho' AS desfecho,
           COALESCE(private.numero_ou_zero(i.dados ->> 'quantidade_divergente'), 0) AS pecas,
           CASE WHEN i.dados ? 'quantidade_considerada' THEN COALESCE(private.numero_ou_zero(i.dados ->> 'quantidade_considerada'), 0) END AS considerada,
           CASE WHEN i.dados ->> 'valor_abatimento' ~ '^[0-9]+([.][0-9]+)?$' THEN (i.dados ->> 'valor_abatimento')::numeric END AS valor,
           CASE WHEN pg_input_is_valid(i.dados ->> 'resolvida_em', 'timestamptz') THEN (i.dados ->> 'resolvida_em')::timestamptz END AS resolvida_em
      FROM public.evento_inbox i
     WHERE private.oc_do_evento(i.ids, i.dados) = p_oc AND NULLIF(i.dados ->> 'ocorrencia_id', '') IS NOT NULL
       AND ((i.tipo = 'ocorrencia.aberta' AND i.origem IN ('estoki', 'promo_estoki'))
            -- Abertura com erro segura do mesmo jeito; resolução com erro ou sem data não vale.
            OR (i.tipo = 'ocorrencia.resolvida' AND i.origem IN ('supply', 'promo_supply') AND pg_input_is_valid(i.dados ->> 'resolvida_em', 'timestamptz')
                AND NOT EXISTS (SELECT 1 FROM public.evento_inbox_erros e WHERE e.evento_id = i.evento_id AND e.resolvido_em IS NULL)))
  ),
  aberturas AS (
    SELECT a.id, max(a.ocorrido_em) AS em, (array_agg(a.pecas ORDER BY a.ocorrido_em DESC, a.recebido_em DESC))[1] AS pecas,
           max(a.recebido_em) FILTER (WHERE a.pecas <> a.pecas_antes AND a.ocorrido_em >= a.em_antes) AS corrigida_em
      FROM (SELECT x.*, lag(x.pecas) OVER (PARTITION BY x.id ORDER BY x.recebido_em, x.ocorrido_em) AS pecas_antes,
                     max(x.ocorrido_em) OVER (PARTITION BY x.id ORDER BY x.recebido_em, x.ocorrido_em ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS em_antes
              FROM avisos x WHERE x.tipo = 'ocorrencia.aberta') a
     GROUP BY a.id
  ),
  -- Vale só a resolução mais nova de cada ocorrência: o desconto dela substitui o anterior, e pode ser zero.
  ultimas AS (
    SELECT DISTINCT ON (r.id) r.id, max(r.ocorrido_em) OVER (PARTITION BY r.id) AS em, r.valor, r.desfecho, r.ocorrido_em, r.considerada, max(r.recebido_em) OVER (PARTITION BY r.id) AS chegou_em
      FROM avisos r WHERE r.tipo = 'ocorrencia.resolvida'
     ORDER BY r.id, r.resolvida_em DESC NULLS LAST, r.ocorrido_em DESC, r.valor IS NULL, r.recebido_em DESC
  )
  SELECT COALESCE(a.id, u.id),
         COALESCE(u.id IS NULL OR a.em > u.em OR CASE WHEN u.considerada IS NULL THEN a.corrigida_em > u.chegou_em ELSE a.pecas <> u.considerada END, false),
         COALESCE(u.valor IS NULL AND u.desfecho IN ('abatimento', 'conserto_cobrado'), false),
         -- Peça devolvida não se paga: a quantidade certa vem no encerramento.
         COALESCE(u.valor IS NULL AND u.desfecho = 'devolucao', false) AND NOT EXISTS (
           SELECT 1 FROM public.compras_encerradas e WHERE e.supply_pedido_compra_id = p_oc AND e.encerrada_em >= u.ocorrido_em),
         COALESCE(u.valor, 0), a.em
    FROM aberturas a FULL JOIN ultimas u ON u.id = a.id
$function$;

-- 3. O saldo espera pela ocorrência --------------------------------------------------------------------------------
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
    -- Peça com defeito aceita com desconto só conta quando o Estoque a aprova numa nova triagem.
    SELECT count(*) AS n, COALESCE(sum(pecas), 0) AS pecas,
           COALESCE((array_agg(inteiro ORDER BY ocorrido_em DESC))[1], false) AS ultimo_inteiro
      FROM avisos
  ),
  ocorrencias AS (
    SELECT COALESCE(bool_or(o.aberta), false) AS aberta, COALESCE(bool_or(o.sem_valor), false) AS sem_valor,
           COALESCE(bool_or(o.espera_encerramento), false) AS espera
      FROM private.ocorrencias_da_compra(p_oc) o
  ),
  -- Coleta: Compras pode autorizar mesmo com a ocorrência aberta, com o motivo, depois que ela abriu.
  autorizada AS (
    SELECT EXISTS (
      SELECT 1 FROM public.evento_inbox i
       WHERE private.gatilho_do_evento(i.tipo) = 'coleta_liberada' AND private.oc_do_evento(i.ids, i.dados) = p_oc
         AND i.origem IN ('supply', 'promo_supply') AND i.dados ->> 'apesar_da_ocorrencia' = 'true'
         AND NULLIF(btrim(i.dados ->> 'motivo_codigo'), '') IS NOT NULL
         AND i.ocorrido_em > (SELECT max(o.aberta_em) FROM private.ocorrencias_da_compra(p_oc) o WHERE o.aberta)) AS sim
  ),
  compra AS (
    SELECT q.quantidade, e.quantidade_final AS encerrada_com,
           -- Encerramento que chegou antes do pedido, falando de outra quantidade.
           COALESCE(q.quantidade, 0) > 0 AND e.quantidade_total <> q.quantidade AS divergente
      FROM (SELECT private.quantidade_da_compra(p_oc, p_compra) AS quantidade) q
      LEFT JOIN public.compras_encerradas e ON e.supply_pedido_compra_id = p_oc
  )
  SELECT CASE
    WHEN p_gatilho IS NULL OR p_gatilho NOT IN ('triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') THEN NULL
    WHEN r.n = 0 THEN 'sem_aviso'
    WHEN p_gatilho = 'coleta_liberada' THEN CASE WHEN o.aberta AND NOT a.sim THEN 'ocorrencia_aberta' END
    WHEN o.aberta THEN 'ocorrencia_aberta'
    WHEN o.sem_valor THEN 'ocorrencia_sem_valor'
    WHEN o.espera THEN 'aguarda_encerramento'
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
    FROM resumo r, compra c, ocorrencias o, autorizada a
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
  c_motivos constant text[] := ARRAY['ocorrencia_aberta', 'ocorrencia_sem_valor', 'aguarda_encerramento', 'triagem_parcial', 'triagem_repetida', 'recebimento_com_divergencia',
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
         AND p.liberacao_status = 'liberada'
         AND c.status IN ('pendente', 'vencido', 'parcial') AND private.ja_saiu(c.id, c.valor_pago) <= COALESCE(c.valor_pago, 0)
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
             motivo_rejeicao = CASE WHEN v_retido LIKE 'ocorrencia%' THEN 'Abriu uma ocorrência nesta compra' ELSE 'A compra deixou de estar completa' END
                || ': confira e aprove de novo quando o saldo voltar a ser liberado.'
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

CREATE OR REPLACE FUNCTION private.avisa_financeiro(p_empresa uuid, p_id uuid, p_tipo text, p_titulo text, p_mensagem text, p_entidade text DEFAULT 'compra')
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
  SELECT u.user_id, p_empresa, p_tipo, p_titulo, p_mensagem, 'alta', p_id, p_entidade,
         CASE p_entidade WHEN 'conta_pagar' THEN '/contas-pagar' WHEN 'conta_receber' THEN '/contas-receber' ELSE '/aprovacoes' END
    FROM public.user_empresas u
   WHERE u.empresa_id = p_empresa AND u.ativo
     AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.user_id AND r.role IN ('admin', 'financeiro') AND r.is_active)
$function$;

-- O código do alerta é uuid no banco em uso e texto na montagem do zero: a conversão serve aos dois.
CREATE OR REPLACE FUNCTION private.alerta_empresa_da_conta()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  NEW.empresa_id := COALESCE(NEW.empresa_id, private.empresa_da_entidade_financeira(NEW.entidade_tipo, NEW.entidade_id::text::uuid));
  RETURN NEW;
END
$function$;

-- 4. O devido: total menos o que faltou e menos o desconto ---------------------------------------------------------
CREATE OR REPLACE FUNCTION private.contas_pagar_transicao_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_permitidos text[];
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  -- Pagamento desfeito com confirmação: a conta volta a ficar em aberto.
  IF current_setting('app.desfazer_pagamento', true) = NEW.id::text
     AND OLD.status IN ('pago', 'parcial') AND NEW.status IN ('pendente', 'vencido', 'parcial') THEN
    RETURN NEW;
  END IF;

  -- O desconto que tinha zerado a parcela diminuiu: ela volta a ser devida.
  IF current_setting('app.ajuste_da_compra', true) = NEW.id::text AND OLD.status = 'cancelado' AND NEW.status = 'pendente' THEN
    RETURN NEW;
  END IF;

  v_permitidos := CASE OLD.status
    WHEN 'pendente' THEN ARRAY['pago','parcial','cancelado','vencido']
    WHEN 'vencido'  THEN ARRAY['pago','parcial','cancelado','pendente']
    WHEN 'parcial'  THEN ARRAY['pago','cancelado','pendente','vencido']
    WHEN 'pago'     THEN ARRAY['parcial']
    WHEN 'cancelado' THEN ARRAY[]::text[]
    ELSE ARRAY['pago','parcial','cancelado','vencido','pendente']
  END;

  IF NOT (NEW.status = ANY (v_permitidos)) THEN
    RAISE EXCEPTION 'Transicao de status invalida em contas_pagar: % -> %',
      OLD.status, NEW.status
      USING ERRCODE = '42501',
            HINT = 'Transicoes permitidas a partir de ' || OLD.status || ': '
                   || COALESCE(array_to_string(v_permitidos, ', '), 'nenhuma (status terminal)') || '.';
  END IF;

  RETURN NEW;
END;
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
  v_conta numeric;
  v_recuperar numeric := 0;
  v_encerrada boolean;
  v_abatido numeric;
  v_antes numeric;
  v_cortado numeric;
  v_completar numeric;
  v_completar_antes numeric;
BEGIN
  -- Ninguém paga enquanto o valor muda. A conta primeiro, depois o encerramento: a mesma ordem do pagamento.
  PERFORM 1 FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
    WHERE p.supply_pedido_compra_id = p_oc ORDER BY p.parcela FOR UPDATE OF c;
  SELECT * INTO e FROM public.compras_encerradas x WHERE x.supply_pedido_compra_id = p_oc FOR UPDATE;
  -- Quantidade diferente da do pedido: não mexe em valor; `saldo_retido` segura e diz por quê.
  v_encerrada := FOUND AND e.quantidade_total = COALESCE(NULLIF(private.quantidade_da_compra(p_oc), 0), e.quantidade_total);
  SELECT COALESCE(sum(o.abatido), 0) INTO v_abatido FROM private.ocorrencias_da_compra(p_oc) o;
  SELECT x.valor_a_recuperar, x.valor_a_completar INTO v_antes, v_completar_antes FROM public.compras_ajustes x WHERE x.supply_pedido_compra_id = p_oc FOR UPDATE;
  IF NOT v_encerrada AND v_abatido = 0 AND v_antes IS NULL THEN
    RETURN;
  END IF;
  SELECT sum(p.valor_solicitado), (array_agg(p.empresa_id))[1], max(p.compra_numero),
         sum(LEAST(p.valor_solicitado, c.valor + COALESCE(p.credito_abatido, 0)))
           FILTER (WHERE c.status <> 'cancelado' AND NOT private.saldo_ajustavel(p, c)),
         sum(GREATEST((c.metadata ->> 'valor_antes_do_encerramento')::numeric - c.valor, 0))
           FILTER (WHERE c.status <> 'cancelado' AND NOT private.saldo_ajustavel(p, c))
    INTO v_total, v_empresa, v_numero, v_resta, v_cortado
    FROM public.pagamento_solicitado_parcelas p JOIN public.contas_pagar c ON c.id = p.conta_pagar_id
   WHERE p.supply_pedido_compra_id = p_oc;
  IF v_total IS NULL THEN
    RETURN;   -- o pedido de pagamento ainda não chegou; aplica quando as parcelas nascerem
  END IF;
  -- Sem preço informado, o unitário é o total dividido pela quantidade comprada.
  -- Zero peças: nada é devido, nem o frete.
  v_faltante := CASE WHEN NOT v_encerrada THEN 0 WHEN e.quantidade_final = 0 THEN v_total
    ELSE LEAST(v_total, round(COALESCE(e.valor_faltante, v_total / e.quantidade_total * (e.quantidade_total - e.quantidade_final)), 2)) END;
  v_abatido := round(LEAST(v_abatido, v_total - v_faltante), 2);
  v_resta := v_total - v_faltante - v_abatido - COALESCE(v_resta, 0);

  FOR r IN
    SELECT p.*, c.valor AS conta_valor, COALESCE(c.valor_pago, 0) AS conta_paga,
           c.status = 'cancelado' AS conta_cancelada,
           -- Só sobe o que este ajuste baixou: valor mudado à mão depois fica como a pessoa deixou.
           CASE WHEN (c.metadata ->> 'valor_do_ajuste')::numeric = c.valor
                THEN (c.metadata ->> 'valor_antes_do_encerramento')::numeric ELSE c.valor END AS valor_antes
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
    -- Desconto que diminui devolve o valor, até o que a conta tinha antes do primeiro ajuste. Subiu, pede nova aprovação.
    IF v_conta > r.conta_valor THEN
      v_conta := GREATEST(LEAST(v_conta, r.valor_antes), r.conta_valor);
    END IF;
    IF v_conta <> r.conta_valor THEN
      IF r.conta_cancelada THEN
        PERFORM set_config('app.ajuste_da_compra', r.conta_pagar_id::text, true);
        UPDATE public.contas_pagar c SET status = 'pendente' WHERE c.id = r.conta_pagar_id;
        PERFORM set_config('app.ajuste_da_compra', '', true);
      END IF;
      UPDATE public.contas_pagar c
         SET valor = v_conta,
             status = CASE WHEN v_conta = 0 THEN 'cancelado' ELSE c.status END,
             metadata = COALESCE(c.metadata, '{}'::jsonb) || jsonb_build_object(
               'valor_antes_do_encerramento', COALESCE((c.metadata ->> 'valor_antes_do_encerramento')::numeric, r.conta_valor),
               'valor_do_ajuste', v_conta,
               'compra_encerrada_evento_id', e.evento_id)
       WHERE c.id = r.conta_pagar_id;
      -- Já saiu tudo o que era devido nela: a conta fecha. Sem aprovação valendo, fica como parcial, sem nada a pagar.
      IF v_conta > 0 AND v_conta <= r.conta_paga THEN
        BEGIN
          UPDATE public.contas_pagar c SET status = 'pago' WHERE c.id = r.conta_pagar_id;
        EXCEPTION WHEN insufficient_privilege THEN
          RAISE DEBUG 'conta % segue parcial: falta aprovação valendo', r.conta_pagar_id;
        END;
      END IF;
    END IF;
  END LOOP;

  v_recuperar := v_recuperar + GREATEST(-v_resta, 0);
  -- O desconto diminuiu depois que a parcela já tinha saído por menos: falta completar, e uma pessoa decide como.
  v_completar := LEAST(GREATEST(v_resta, 0), COALESCE(v_cortado, 0));
  v_numero := COALESCE(e.compra_numero, v_numero);
  INSERT INTO public.compras_ajustes AS x
    (supply_pedido_compra_id, empresa_id, compra_numero, valor_total, valor_faltante, valor_abatido, valor_a_pagar, valor_a_recuperar, valor_a_completar)
  VALUES (p_oc, v_empresa, v_numero, v_total, v_faltante, v_abatido, v_total - v_faltante - v_abatido, v_recuperar, v_completar)
  ON CONFLICT (supply_pedido_compra_id) DO UPDATE SET compra_numero = excluded.compra_numero, valor_total = excluded.valor_total,
    valor_faltante = excluded.valor_faltante, valor_abatido = excluded.valor_abatido, valor_a_pagar = excluded.valor_a_pagar,
    valor_a_recuperar = excluded.valor_a_recuperar, valor_a_completar = excluded.valor_a_completar, atualizado_em = now();
  IF v_encerrada THEN
    UPDATE public.compras_encerradas x
       SET empresa_id = v_empresa, compra_numero = v_numero, valor_total = v_total, valor_faltante = v_faltante,
           valor_a_pagar = v_total - v_faltante - v_abatido, valor_a_recuperar = v_recuperar, aplicada_em = COALESCE(x.aplicada_em, now())
     WHERE x.supply_pedido_compra_id = p_oc;
  END IF;

  IF v_recuperar > COALESCE(v_antes, 0) THEN
    PERFORM private.avisa_financeiro(v_empresa, p_oc, 'compra_encerrada', 'Valor a recuperar do fornecedor',
      format('Na compra %s, o que já saiu, contando PIX a caminho, passa do devido em R$ %s.', COALESCE(v_numero, ''),
             translate(to_char(v_recuperar, 'FM999,999,999,990.00'), ',.', '.,')));
  ELSIF v_recuperar = 0 AND v_antes > 0 THEN
    UPDATE public.alertas SET lido = true, status = 'resolvido' WHERE entidade_id::text = p_oc::text AND tipo = 'compra_encerrada';
  END IF;
  IF v_completar > COALESCE(v_completar_antes, 0) THEN
    PERFORM private.avisa_financeiro(v_empresa, p_oc, 'compra_a_completar', 'Falta completar o pagamento ao fornecedor',
      format('Na compra %s, o desconto diminuiu depois do pagamento. Faltam R$ %s para o fornecedor.', COALESCE(v_numero, ''),
             translate(to_char(v_completar, 'FM999,999,999,990.00'), ',.', '.,')));
  ELSIF v_completar = 0 AND v_completar_antes > 0 THEN
    UPDATE public.alertas SET lido = true, status = 'resolvido' WHERE entidade_id::text = p_oc::text AND tipo = 'compra_a_completar';
  END IF;
END
$function$;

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
  -- Vale na hora de pagar, mesmo que o aviso da ocorrência tenha chegado com erro e a parcela ainda conste como liberada.
  IF EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p
              WHERE p.conta_pagar_id = p_conta_pagar_id AND p.liberacao_status = 'liberada'
                AND private.saldo_retido(p.supply_pedido_compra_id, p.gatilho) LIKE 'ocorrencia%') THEN
    RAISE EXCEPTION 'Há uma ocorrência sem solução nesta compra: o pagamento espera Compras resolver' USING ERRCODE = '42501';
  END IF;
  SELECT x.supply_pedido_compra_id, x.valor_a_pagar INTO v_oc, v_devido
    FROM public.pagamento_solicitado_parcelas p
    JOIN public.compras_ajustes x ON x.supply_pedido_compra_id = p.supply_pedido_compra_id
   WHERE p.conta_pagar_id = p_conta_pagar_id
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
    RAISE EXCEPTION 'Este pagamento passa do devido: a compra fechou com menos peças ou com desconto. Nesta conta ainda cabem R$ %',
      translate(to_char(GREATEST(v_devido - v_outras, 0), 'FM999,999,999,990.00'), ',.', '.,') USING ERRCODE = '42501';
  END IF;
END
$function$;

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
    JOIN public.compras_ajustes x ON x.supply_pedido_compra_id = p.supply_pedido_compra_id
   WHERE p.conta_pagar_id = CASE TG_TABLE_NAME WHEN 'asaas_transfers' THEN (to_jsonb(NEW) ->> 'conta_pagar_id')::uuid ELSE NEW.id END;
  IF FOUND THEN
    PERFORM private.aplica_encerramento(v_oc);
  END IF;
  RETURN NULL;
END
$function$;

CREATE OR REPLACE FUNCTION private.encerrar_compra(p_evento_id uuid, p_oc uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  i public.evento_inbox%ROWTYPE;
  v_antes public.compras_encerradas%ROWTYPE;
  v_total numeric;
  v_final numeric;
  v_faltante numeric;
  v_itens jsonb;
BEGIN
  SELECT * INTO i FROM public.evento_inbox x WHERE x.evento_id = p_evento_id;
  IF COALESCE(i.origem, '') NOT IN ('supply', 'promo_supply') THEN
    RAISE EXCEPTION 'compra.encerrada de origem não aceita: %', COALESCE(i.origem, '(vazia)');
  END IF;
  v_total := private.numero_ou_zero(i.dados ->> 'quantidade_total');
  v_final := private.numero_ou_zero(i.dados ->> 'quantidade_final');
  v_itens := CASE WHEN jsonb_typeof(i.dados -> 'itens') = 'array' AND i.dados -> 'itens' <> '[]'::jsonb THEN i.dados -> 'itens' END;
  IF v_total IS NULL OR v_final IS NULL OR v_total <= 0 OR v_final > v_total
     OR i.dados ->> 'quantidade_final' !~ '^[0-9]+([.][0-9]+)?$' THEN
    RAISE EXCEPTION 'compra.encerrada: quantidade_total e quantidade_final inválidas (% de %)',
      i.dados ->> 'quantidade_final', i.dados ->> 'quantidade_total';
  END IF;
  IF NULLIF(btrim(i.dados ->> 'motivo'), '') IS NULL THEN
    RAISE EXCEPTION 'compra.encerrada sem motivo';
  END IF;
  IF v_itens IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_itens) x
                WHERE (x ->> 'quantidade_comprada') !~ '^[0-9]+([.][0-9]+)?$' OR (x ->> 'quantidade_aceita') !~ '^[0-9]+([.][0-9]+)?$'
                   OR (x ->> 'preco_unitario') !~ '^[0-9]+([.][0-9]+)?$'
                   OR x ->> 'quantidade_comprada' IS NULL OR x ->> 'quantidade_aceita' IS NULL OR x ->> 'preco_unitario' IS NULL
                   OR (x ->> 'quantidade_aceita')::numeric > (x ->> 'quantidade_comprada')::numeric)
       OR (SELECT (sum((x ->> 'quantidade_comprada')::numeric), sum((x ->> 'quantidade_aceita')::numeric))
             FROM jsonb_array_elements(v_itens) x) IS DISTINCT FROM (v_total, v_final) THEN
      RAISE EXCEPTION 'compra.encerrada: os itens não fecham com % de %', v_final, v_total;
    END IF;
    SELECT sum(((x ->> 'quantidade_comprada')::numeric - (x ->> 'quantidade_aceita')::numeric) * (x ->> 'preco_unitario')::numeric)
      INTO v_faltante FROM jsonb_array_elements(v_itens) x;
  ELSIF i.dados ->> 'preco_unitario' ~ '^[0-9]+([.][0-9]+)?$' THEN
    v_faltante := (v_total - v_final) * (i.dados ->> 'preco_unitario')::numeric;
  END IF;

  IF COALESCE(private.quantidade_da_compra(p_oc), 0) > 0 AND private.quantidade_da_compra(p_oc) <> v_total THEN
    RAISE EXCEPTION 'compra.encerrada fala de % peças, e o pedido de pagamento desta compra, de %',
      v_total, private.quantidade_da_compra(p_oc);
  END IF;

  -- O preço é o do pedido de pagamento já registrado. Só frete e outros custos ficam por cima das peças.
  IF (SELECT sum(p.valor_solicitado) FROM public.pagamento_solicitado_parcelas p WHERE p.supply_pedido_compra_id = p_oc) + 0.01
     < COALESCE((SELECT sum((x ->> 'quantidade_comprada')::numeric * (x ->> 'preco_unitario')::numeric) FROM jsonb_array_elements(v_itens) x),
                CASE WHEN i.dados ->> 'preco_unitario' ~ '^[0-9]+([.][0-9]+)?$' THEN v_total * (i.dados ->> 'preco_unitario')::numeric END) THEN
    RAISE EXCEPTION 'compra.encerrada com preço maior que o do pedido de pagamento já registrado';
  END IF;

  INSERT INTO public.compras_encerradas
    (supply_pedido_compra_id, evento_id, compra_numero, quantidade_total, quantidade_final, motivo, valor_faltante, encerrada_em)
  VALUES (p_oc, p_evento_id, NULLIF(btrim(i.dados ->> 'compra_numero'), ''), v_total, v_final,
          btrim(i.dados ->> 'motivo'), round(v_faltante, 2), COALESCE(i.ocorrido_em, now()))
  -- Encerramento que ainda não mexeu em valor pode ser corrigido por um mais novo.
  ON CONFLICT (supply_pedido_compra_id) DO UPDATE SET evento_id = excluded.evento_id, compra_numero = excluded.compra_numero,
    quantidade_total = excluded.quantidade_total, quantidade_final = excluded.quantidade_final, motivo = excluded.motivo,
    valor_faltante = excluded.valor_faltante, encerrada_em = excluded.encerrada_em
    WHERE compras_encerradas.aplicada_em IS NULL AND excluded.encerrada_em >= compras_encerradas.encerrada_em;
  IF NOT FOUND THEN
    SELECT * INTO v_antes FROM public.compras_encerradas x WHERE x.supply_pedido_compra_id = p_oc;
    IF (v_antes.quantidade_total, v_antes.quantidade_final) IS DISTINCT FROM (v_total, v_final) THEN
      RAISE EXCEPTION 'compra já encerrada com % de %; chegou outro encerramento com % de %',
        v_antes.quantidade_final, v_antes.quantidade_total, v_final, v_total;
    END IF;
  END IF;
  PERFORM private.aplica_encerramento(p_oc);
END
$function$;

-- 5. Os dois avisos -------------------------------------------------------------------------------------------------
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
  RETURN jsonb_build_object('aberta', o.aberta, 'parcelas_liberadas', v_n);
END
$function$;
REVOKE ALL ON FUNCTION private.ocorrencias_da_compra(uuid), private.avisa_financeiro(uuid, uuid, text, text, text, text), private.processa_ocorrencia(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.eventos_tratador_do_sistema(p_evento_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e         public.evento_inbox%rowtype;
  v_gatilho text;
  v_oc      uuid;
  v_n       integer;
  v_ret     jsonb;
begin
  select * into e from public.evento_inbox where evento_id = p_evento_id;
  if not found then
    raise exception 'evento % nao esta na caixa de entrada', p_evento_id using errcode = '22023';
  end if;

  if e.tipo = 'pagamento.solicitado' then
    if coalesce(e.origem, '') not in ('supply', 'promo_supply') then
      raise exception 'pagamento.solicitado de origem não aceita: %', coalesce(e.origem, '(vazia)');
    end if;
    v_ret := private.processar_pagamento_solicitado(e.evento_id, e.origem, e.ids, e.dados);
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'resultado', v_ret);
  end if;

  -- Cadastro de empresa e chave PIX: o dono é o Singu.
  if e.tipo in ('empresa.criada', 'empresa.atualizada', 'fornecedor.chave_pix.validada', 'fornecedor.chave_pix.bloqueada') then
    if coalesce(e.origem, '') not in ('singu', 'promo_singu') then
      raise exception '% de origem não aceita: %', e.tipo, coalesce(e.origem, '(vazia)');
    end if;
    v_ret := case when e.tipo like 'empresa.%' then private.singu_empresa(e.evento_id) else private.singu_chave_pix(e.evento_id) end;
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'resultado', v_ret);
  end if;

  if e.tipo in ('ocorrencia.aberta', 'ocorrencia.resolvida') then
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'resultado', private.processa_ocorrencia(e.evento_id));
  end if;

  v_gatilho := private.gatilho_do_evento(e.tipo);
  if v_gatilho is not null then
    v_oc := private.oc_do_evento(e.ids, e.dados);
    if v_oc is null then
      raise exception '% sem a OC (ids.supply_pedido_compra_id / dados.compra.id)', e.tipo;
    end if;
    -- Mesma trava por OC da criacao das parcelas (20261214100100): sem ela, um
    -- gatilho que confirma entre o EXISTS do pagamento e o INSERT da parcela
    -- liberava zero linhas e a parcela ficava presa.
    perform pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));
    v_n := private.liberar_parcelas(e.evento_id, v_oc, v_gatilho);
    return jsonb_build_object('tratador', 'finance', 'tipo', e.tipo, 'gatilho', v_gatilho,
                              'parcelas_liberadas', v_n);
  end if;

  -- Mesma mescla do roteador do kit: os ids universais entram como campos de dados.
  v_ret := public.tarefas_processar_evento(
    e.evento_id, e.tipo, e.origem, coalesce(e.ids, '{}'::jsonb) || coalesce(e.dados, '{}'::jsonb));

  -- Regra do Finance (20261215120000), mantida: tipo que ninguem trata nao some, vira
  -- erro ABERTO e o evento espera para ser reprocessado. Quem diz se o tipo tem
  -- tratamento passa a ser o kit (`sem_tratador`, 0.23.0). Antes a conta era feita
  -- aqui pelo resultado vazio, e um tipo com regra ligada cuja condicao nao bateu
  -- (nada a fazer, corretamente) seria gravado como erro.
  if v_ret->>'sem_tratador' = 'true' then
    raise exception 'tipo_nao_tratado: %', e.tipo;
  end if;
  return v_ret;
end;
$function$;

-- 6. Pedido já registrado não muda por reenvio -----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.processar_pagamento_solicitado(p_evento_id uuid, p_origem text, p_ids jsonb, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_oc            uuid := private.oc_do_evento(p_ids, p_dados);
  v_compra        jsonb := p_dados -> 'compra';
  v_fav           jsonb := p_dados -> 'favorecido';
  v_emp           jsonb := p_dados -> 'empresa_pagadora';
  v_parcelas      jsonb := p_dados -> 'parcelas';
  v_numero        text := NULLIF(btrim(v_compra ->> 'numero'), '');
  v_total         numeric;
  v_cnpj_forn     text := regexp_replace(COALESCE(v_fav ->> 'cnpj', ''), '\D', '', 'g');
  v_cnpj_emp      text := regexp_replace(COALESCE(v_emp ->> 'cnpj', ''), '\D', '', 'g');
  v_razao         text := NULLIF(btrim(v_fav ->> 'razao_social'), '');
  v_forma         text := NULLIF(btrim(p_dados ->> 'forma_pagamento'), '');
  v_banco         text := NULLIF(btrim(p_dados ->> 'banco_pagador'), '');
  v_prioridade    text := NULLIF(btrim(p_dados ->> 'prioridade'), '');
  v_solicitante   uuid;
  v_empresa_id    uuid;
  v_fornecedor_id uuid;
  v_cc_id         uuid;
  v_n             integer;
  v_soma          numeric := 0;
  v_item          jsonb;
  v_k             integer;
  v_valor         numeric;
  v_gatilho       text;
  v_liberada      boolean;
  v_venc          date;
  v_pend_base     text[] := '{}';
  v_pend          text[];
  v_conta_id      uuid;
  v_abatido       numeric;
  v_resto         numeric;
  v_cred          record;
  v_uso           numeric;
  v_usos          jsonb;
  v_criadas       integer := 0;
  v_ja_existiam   integer := 0;
  v_chave_pix_ok  boolean;
  v_distintas     integer;
  v_min           integer;
  v_max           integer;
  v_residuo       numeric;
  v_evento_liberador uuid;
  v_retido        text;
BEGIN
  -- Checagem de dados completos: o que falta aqui recusa o evento inteiro.
  IF v_oc IS NULL THEN
    RAISE EXCEPTION 'pagamento.solicitado sem a OC (dados.compra.id / ids.supply_pedido_compra_id)';
  END IF;
  IF jsonb_typeof(v_parcelas) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem a lista de parcelas', v_oc;
  END IF;
  v_n := jsonb_array_length(v_parcelas);
  IF v_n < 1 OR v_n > 12 THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % com % parcelas (aceito: 1 a 12)', v_oc, v_n;
  END IF;
  BEGIN
    v_total := (v_compra ->> 'valor_total')::numeric;
  EXCEPTION WHEN others THEN
    v_total := NULL;
  END;
  IF v_total IS NULL OR v_total <= 0 THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem valor total', v_oc;
  END IF;
  IF length(v_cnpj_forn) <> 14 OR v_razao IS NULL THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem favorecido completo (CNPJ e razão social)', v_oc;
  END IF;
  IF length(v_cnpj_emp) <> 14 THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % sem o CNPJ da empresa pagadora', v_oc;
  END IF;
  IF v_prioridade IS NOT NULL AND v_prioridade NOT IN ('urgente', 'diaria') THEN
    RAISE EXCEPTION 'pagamento.solicitado da OC % com prioridade inválida: %', v_oc, v_prioridade;
  END IF;
  IF (p_dados ->> 'solicitante_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_solicitante := (p_dados ->> 'solicitante_id')::uuid;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(v_parcelas) LOOP
    IF COALESCE(v_item ->> 'gatilho', '') NOT IN
         ('entrada', 'triagem_aprovada', 'recebimento_conferido', 'coleta_liberada') THEN
      RAISE EXCEPTION 'OC %: gatilho de parcela inválido: %', v_oc, COALESCE(v_item ->> 'gatilho', '(vazio)');
    END IF;
    IF COALESCE(v_item ->> 'parcela', '') !~ '^[0-9]{1,2}$'
       OR COALESCE((v_item ->> 'valor')::numeric, 0) <= 0 THEN
      RAISE EXCEPTION 'OC %: parcela sem número ou sem valor positivo', v_oc;
    END IF;
    v_soma := v_soma + (v_item ->> 'valor')::numeric;
  END LOOP;
  SELECT count(DISTINCT (value ->> 'parcela')::int),
         min((value ->> 'parcela')::int),
         max((value ->> 'parcela')::int)
    INTO v_distintas, v_min, v_max
    FROM jsonb_array_elements(v_parcelas);
  IF v_distintas <> v_n THEN
    RAISE EXCEPTION 'OC %: número de parcela repetido', v_oc;
  END IF;
  -- Numeração obrigatoriamente 1..N: com buraco (ex.: só a parcela 2) a conta
  -- nasceria "parcela 2/1" e o total de parcelas ficaria errado.
  IF v_min <> 1 OR v_max <> v_n THEN
    RAISE EXCEPTION 'OC %: numeração de parcelas deve ser contígua de 1 a % (recebido: % a %)',
      v_oc, v_n, v_min, v_max;
  END IF;
  -- Soma divergente recusa. Resíduo de arredondamento de até 1 centavo é
  -- aceito (o percentual vem do Supply), mas fica registrado na conta em
  -- metadata.residuo_centavos: nada é absorvido em silêncio.
  v_residuo := round(v_soma - v_total, 2);
  IF abs(v_residuo) > 0.01 THEN
    RAISE EXCEPTION 'OC %: parcelas somam % e a compra vale %', v_oc, v_soma, v_total;
  END IF;

  -- Empresa pagadora (B6): pelo CNPJ; desconhecida recusa (pagar pela empresa
  -- errada é problema fiscal; nada de "empresa padrão").
  SELECT e.id INTO v_empresa_id
    FROM public.empresas e
   WHERE regexp_replace(COALESCE(e.cnpj, ''), '\D', '', 'g') = v_cnpj_emp
   ORDER BY e.ativo DESC, e.created_at
   LIMIT 1;
  IF v_empresa_id IS NULL THEN
    RAISE EXCEPTION 'OC %: empresa pagadora com CNPJ % não está cadastrada no Finance', v_oc, v_cnpj_emp;
  END IF;

  -- Serializa os pedidos da mesma OC (dois eventos ao mesmo tempo).
  PERFORM pg_advisory_xact_lock(hashtextextended('pagamento.solicitado:' || v_oc::text, 0));

  -- Pedido reenviado: valor e parcelas são os do primeiro. Parcela a mais criaria uma conta além do
  -- valor da compra; o Supply cancela e refaz.
  IF EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p WHERE p.supply_pedido_compra_id = v_oc)
     AND EXISTS (SELECT 1 FROM jsonb_array_elements(v_parcelas) x
                  WHERE NOT EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p
                                     WHERE p.supply_pedido_compra_id = v_oc AND p.parcela = (x.value ->> 'parcela')::int)) THEN
    RAISE EXCEPTION 'OC %: já existe pedido de pagamento com % parcela(s) e chegou outro com %', v_oc,
      (SELECT count(*) FROM public.pagamento_solicitado_parcelas p WHERE p.supply_pedido_compra_id = v_oc), v_n;
  END IF;

  -- Favorecido por referência ao cadastro: fornecedor do Finance pelo CNPJ (da
  -- empresa pagadora ou sem empresa); ausente → cadastrado aqui, sem chave PIX
  -- (a chave só vale depois de validada, PR #772).
  --
  -- `fornecedores.cnpj` é UNIQUE global: dois pedidos de OCs diferentes com o
  -- mesmo CNPJ ainda não cadastrado colidiriam no INSERT (o perdedor perderia o
  -- evento inteiro). Trava pelo CNPJ normalizado serializa o cadastro — a
  -- consulta logo abaixo, já com a trava, enxerga a linha gravada pelo outro.
  PERFORM pg_advisory_xact_lock(hashtextextended('fornecedor.cnpj:' || v_cnpj_forn, 0));
  SELECT f.id INTO v_fornecedor_id
    FROM public.fornecedores f
   WHERE regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '\D', '', 'g') = v_cnpj_forn
     AND (f.empresa_id = v_empresa_id OR f.empresa_id IS NULL)
   ORDER BY (f.empresa_id = v_empresa_id) DESC NULLS LAST, f.ativo DESC, f.created_at
   LIMIT 1;
  IF v_fornecedor_id IS NULL THEN
    INSERT INTO public.fornecedores (razao_social, cnpj, empresa_id, ativo, observacoes)
    VALUES (left(v_razao, 255), v_cnpj_forn, v_empresa_id, true,
            'Cadastrado pelo pedido de pagamento do Promo Supply (RB-009). Chave PIX ainda não validada.')
    RETURNING id INTO v_fornecedor_id;
    v_pend_base := v_pend_base || 'fornecedor_cadastrado_pelo_pedido'::text;
  END IF;

  IF p_dados #>> '{centro_custo,code}' IS NOT NULL THEN
    SELECT c.id INTO v_cc_id
      FROM public.centros_custo c
     WHERE c.empresa_id = v_empresa_id AND c.codigo = p_dados #>> '{centro_custo,code}'
       AND COALESCE(c.ativo, true)
     LIMIT 1;
    IF v_cc_id IS NULL THEN
      v_pend_base := v_pend_base || 'centro_custo_sem_correspondencia'::text;
    END IF;
  END IF;

  IF v_banco IS NULL THEN
    v_pend_base := v_pend_base || 'banco_pagador_ausente'::text;
  END IF;
  IF COALESCE(v_forma, 'pix') = 'pix' THEN
    v_chave_pix_ok := false;
    IF to_regclass('public.fornecedor_chaves_pix') IS NOT NULL THEN
      EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.fornecedor_chaves_pix k
                               WHERE k.fornecedor_id = $1 AND k.status = ''validada'')'
         INTO v_chave_pix_ok USING v_fornecedor_id;
    END IF;
    IF NOT v_chave_pix_ok THEN
      v_pend_base := v_pend_base || 'chave_pix_validada_ausente'::text;
    END IF;
  END IF;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(v_parcelas) ORDER BY (value ->> 'parcela')::int
  LOOP
    v_k := (v_item ->> 'parcela')::int;
    v_valor := round((v_item ->> 'valor')::numeric, 2);
    v_gatilho := v_item ->> 'gatilho';
    v_venc := COALESCE(NULLIF(v_item ->> 'vencimento', '')::date, CURRENT_DATE);

    IF EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p
                WHERE p.supply_pedido_compra_id = v_oc AND p.parcela = v_k) THEN
      v_ja_existiam := v_ja_existiam + 1;   -- nunca duas contas para a mesma parcela
      -- Pedido registrado não muda de valor: o Supply cancela e refaz.
      IF EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p
                  WHERE p.supply_pedido_compra_id = v_oc AND p.parcela = v_k AND p.valor_solicitado <> v_valor) THEN
        RAISE EXCEPTION 'OC %: a parcela % já está registrada com outro valor. Cancele e refaça o pedido de pagamento', v_oc, v_k;
      END IF;
      CONTINUE;
    END IF;

    -- Liberada: entrada sempre; as outras se o evento do gatilho já chegou.
    -- Guarda o evento que liberou: a parcela nasce 'liberada' e o
    -- `liberar_parcelas` não volta nela (só mexe em 'aguardando_gatilho'), então
    -- sem isso a trilha de auditoria da liberação ficaria vazia para sempre.
    v_evento_liberador := NULL;
    v_retido := private.saldo_retido(v_oc, v_gatilho, v_compra);
    IF v_gatilho <> 'entrada' AND v_retido IS NULL THEN
      SELECT i.evento_id INTO v_evento_liberador
        FROM public.evento_inbox i
       WHERE private.gatilho_do_evento(i.tipo) = v_gatilho
         AND private.oc_do_evento(i.ids, i.dados) = v_oc
       ORDER BY i.recebido_em DESC
       LIMIT 1;
    END IF;
    v_liberada := v_gatilho = 'entrada' OR v_evento_liberador IS NOT NULL;
    v_pend := v_pend_base;
    IF v_retido <> 'sem_aviso' THEN
      v_pend := v_pend || v_retido;
    END IF;
    v_conta_id := gen_random_uuid();

    -- Crédito do fornecedor (B7): FIFO, mesma empresa pagadora. Calculado antes
    -- de gravar a conta: ela já nasce com o valor a pagar (sem UPDATE depois).
    v_abatido := 0;
    v_resto := v_valor;
    v_usos := '[]'::jsonb;
    FOR v_cred IN
      SELECT c.id, c.saldo FROM public.fornecedor_creditos c
       WHERE c.fornecedor_id = v_fornecedor_id AND c.empresa_id = v_empresa_id
         AND c.status = 'ativo' AND c.saldo > 0
       ORDER BY c.criado_em, c.id
       FOR UPDATE
    LOOP
      EXIT WHEN v_resto <= 0;
      v_uso := least(v_cred.saldo, v_resto);
      UPDATE public.fornecedor_creditos
         SET saldo = saldo - v_uso,
             status = CASE WHEN saldo - v_uso = 0 THEN 'esgotado' ELSE status END
       WHERE id = v_cred.id;
      v_usos := v_usos || jsonb_build_object('credito_id', v_cred.id, 'valor', v_uso);
      v_abatido := v_abatido + v_uso;
      v_resto := v_resto - v_uso;
    END LOOP;
    IF v_resto = 0 THEN
      v_pend := '{}';    -- quitada pelo crédito: nada a pagar, nada pendente
    END IF;

    INSERT INTO public.contas_pagar (
      id, descricao, valor, data_vencimento, status, valor_pago, data_pagamento,
      fornecedor_id, fornecedor_nome, empresa_id, centro_custo_id, forma_pagamento,
      numero_documento, observacoes, parcela_atual, total_parcelas, tags, metadata
    ) VALUES (
      v_conta_id,
      left(format('OC %s — parcela %s/%s — %s', COALESCE(v_numero, v_oc::text), v_k, v_n, v_razao), 255),
      v_resto, v_venc,
      -- Quitada pelo crédito: só registro (status pago, nada pago em dinheiro).
      CASE WHEN v_resto = 0 THEN 'pago' ELSE 'pendente' END,
      CASE WHEN v_resto = 0 THEN 0 END,
      CASE WHEN v_resto = 0 THEN CURRENT_DATE END,
      v_fornecedor_id, left(v_razao, 255), v_empresa_id, v_cc_id,
      CASE WHEN v_resto = 0 THEN 'credito_fornecedor' ELSE v_forma END,
      format('OC %s/%s', COALESCE(v_numero, v_oc::text), v_k),
      format('Pedido de pagamento do Promo Supply. Gatilho: %s.', v_gatilho)
        || CASE WHEN v_abatido > 0
                THEN format(' Crédito do fornecedor abatido: R$ %s (parcela pedida: R$ %s).', v_abatido, v_valor)
                ELSE '' END,
      v_k, v_n,
      CASE WHEN v_liberada OR v_resto = 0 THEN ARRAY['supply'] ELSE ARRAY['supply', 'aguardando_' || v_gatilho] END,
      jsonb_strip_nulls(jsonb_build_object(
        'origem', 'promo_supply', 'evento_id', p_evento_id,
        'supply_pedido_compra_id', v_oc, 'compra_numero', v_numero,
        'parcela', v_k, 'total_parcelas', v_n, 'gatilho', v_gatilho,
        'liberacao', CASE WHEN v_liberada THEN 'liberada' ELSE 'aguardando_gatilho' END,
        'supply_pagamento_id', v_item ->> 'pagamento_id',
        'solicitante_supply_id', v_solicitante, 'prioridade', v_prioridade,
        'banco_pagador', v_banco, 'centro_custo_supply', p_dados -> 'centro_custo',
        'valor_solicitado', v_valor,
        'credito_abatido', NULLIF(v_abatido, 0),
        'liberada_por_evento_id', v_evento_liberador,
        'residuo_centavos', NULLIF(v_residuo, 0),
        'pendencias', CASE WHEN cardinality(v_pend) > 0 THEN to_jsonb(v_pend) END
      ))
    );

    INSERT INTO public.fornecedor_credito_usos (credito_id, empresa_id, conta_pagar_id, valor)
    SELECT (u ->> 'credito_id')::uuid, v_empresa_id, v_conta_id, (u ->> 'valor')::numeric
      FROM jsonb_array_elements(v_usos) u;

    INSERT INTO public.pagamento_solicitado_parcelas (
      evento_id, origem, supply_pedido_compra_id, compra_numero, parcela, total_parcelas,
      parcela_chave, supply_pagamento_id, gatilho, liberacao_status, liberada_em,
      liberada_por_evento_id,
      percentual, valor_solicitado, credito_abatido, conta_pagar_id, empresa_id,
      fornecedor_id, solicitante_id, prioridade, pendencias
    ) VALUES (
      p_evento_id, COALESCE(p_origem, 'promo_supply'), v_oc, v_numero, v_k, v_n,
      COALESCE(NULLIF(v_item ->> 'idempotency_key', ''), v_oc::text || ':' || v_k::text),
      CASE WHEN (v_item ->> 'pagamento_id') ~* '^[0-9a-f-]{36}$' THEN (v_item ->> 'pagamento_id')::uuid END,
      v_gatilho,
      CASE WHEN v_liberada THEN 'liberada' ELSE 'aguardando_gatilho' END,
      CASE WHEN v_liberada THEN now() END,
      v_evento_liberador,
      NULLIF(v_item ->> 'percentual', '')::numeric, v_valor, v_abatido, v_conta_id, v_empresa_id,
      v_fornecedor_id, v_solicitante, v_prioridade, v_pend
    );

    -- Gancho do RB-024 (tarefa "Pagar fornecedor"): sem destino, fica na outbox.
    PERFORM private.finance_fato_publicar(
      'conta_pagar.criada', 'finance',
      jsonb_build_object('conta_pagar_id', v_conta_id, 'parcela', v_k, 'total_parcelas', v_n,
                         'gatilho', v_gatilho, 'liberada', v_liberada, 'valor', v_resto,
                         'credito_abatido', v_abatido, 'empresa_id', v_empresa_id,
                         'fornecedor_id', v_fornecedor_id, 'prioridade', v_prioridade,
                         'solicitante_supply_id', v_solicitante, 'pendencias', to_jsonb(v_pend)),
      jsonb_build_object('supply_pedido_compra_id', v_oc::text),
      'conta_pagar.criada:' || v_oc::text || ':' || v_k::text
    );
    v_criadas := v_criadas + 1;
  END LOOP;

  -- Nem de quantidade. Pedido que não a informou pode recebê-la depois.
  IF v_ja_existiam > 0 AND private.numero_ou_zero(v_compra ->> 'quantidade_total') <> private.quantidade_da_compra(v_oc) THEN
    RAISE EXCEPTION 'OC %: o pedido já está registrado com % peças, e chegou outro com %. Cancele e refaça o pedido de pagamento',
      v_oc, private.quantidade_da_compra(v_oc), v_compra ->> 'quantidade_total';
  END IF;
  -- Compra encerrada antes deste pedido: as parcelas nascem e já são ajustadas.
  PERFORM private.aplica_encerramento(v_oc);
  RETURN jsonb_build_object('oc', v_oc, 'criadas', v_criadas, 'ja_existiam', v_ja_existiam);
END
$function$;
