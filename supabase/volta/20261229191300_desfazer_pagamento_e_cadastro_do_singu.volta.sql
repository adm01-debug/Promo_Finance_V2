-- Volta de 20261229191300_desfazer_pagamento_e_cadastro_do_singu.sql (PR #1472), parte 1.
-- Devolve funcoes/indices/tabela do fluxo 'desfazer pagamento'.
\set ON_ERROR_STOP on

BEGIN;

-- RASCUNHO gerado por conferir-entrega.py a partir da estrutura real. Leia, complete o que estiver em FALTA e rode a conferencia de novo.
\set ON_ERROR_STOP on
BEGIN;
CREATE OR REPLACE FUNCTION public.aprovar_solicitacao_pagamento(p_solicitacao_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_conta_pagar_id uuid;
  v_empresa_id uuid;
  v_solicitante_id uuid;
  v_fornecedor_id uuid;
  v_categoria_id uuid;
  v_valor numeric;
  v_lancador_id uuid;
  v_valor_alcada numeric;
  v_fornecedor text;
  v_linhas integer;
  v_assinaturas integer;
  v_quorum integer;
  v_substituto boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  -- FOR UPDATE serializa aprovações concorrentes da mesma solicitação.
  SELECT s.conta_pagar_id, cp.empresa_id, s.user_id, cp.fornecedor_id, cp.categoria_id, cp.valor, cp.user_id
    INTO v_conta_pagar_id, v_empresa_id, v_solicitante_id, v_fornecedor_id, v_categoria_id, v_valor, v_lancador_id
  FROM public.solicitacoes_aprovacao s
  LEFT JOIN public.contas_pagar cp ON cp.id = s.conta_pagar_id
  WHERE s.id = p_solicitacao_id
    AND s.status = 'pendente'
  FOR UPDATE OF s;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'solicitacao_nao_pendente' USING ERRCODE = 'P0002';
  END IF;

  IF v_conta_pagar_id IS NULL THEN
    RAISE EXCEPTION 'solicitacao_sem_conta_pagar' USING ERRCODE = '22023';
  END IF;

  -- Segregação de função: quem lançou ou pediu a conta, alguma vez, nunca a aprova.
  IF v_uid = v_solicitante_id OR v_uid = v_lancador_id OR private.eu_pedi_a_conta(v_conta_pagar_id) THEN
    RAISE EXCEPTION 'autoaprovacao_nao_permitida' USING ERRCODE = '42501';
  END IF;

  -- Alçada por papel (A9 / DD-43): até o limite aprova o analista financeiro;
  -- acima, só a Diretora Financeira, sem teto. O valor que conta é o maior entre
  -- a conta, o total da ordem de compra e o que soma para quem recebe, no dia e em sete dias.
  v_valor_alcada := private.valor_para_alcada(v_conta_pagar_id, v_valor);
  -- Sem fornecedor cadastrado, a faixa é a mesma. A tarifa só dispensa aprovação até o limite.
  IF (NOT private.dispensa_aprovacao(v_conta_pagar_id, v_fornecedor_id, v_categoria_id)
      OR v_valor_alcada > private.alcada_limite_analista())
     AND NOT private.aprovador_na_alcada(v_uid, v_valor_alcada) THEN
    -- Titular fora: valem dois substitutos, juntos.
    v_substituto := private.substituto_vale(v_uid, v_conta_pagar_id);
    IF NOT v_substituto THEN
      RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
        DETAIL = format(
          'Pagamento de R$ %s (R$ %s na alçada, com a ordem de compra e o que soma para quem recebe): até R$ %s aprova o analista financeiro; acima, a Diretora Financeira ou um sócio.',
          v_valor, v_valor_alcada, private.alcada_limite_analista()
        );
    END IF;
    IF EXISTS (SELECT 1 FROM public.aprovacao_assinaturas a WHERE a.solicitacao_id = p_solicitacao_id AND a.user_id = v_uid) THEN
      RAISE EXCEPTION 'ja_assinou' USING ERRCODE = '22023',
        DETAIL = 'Você já assinou este pagamento. Falta a assinatura da outra pessoa.';
    END IF;
  END IF;

  v_quorum := private.quorum_aprovacao(v_empresa_id, v_valor);
  IF v_substituto THEN
    v_quorum := GREATEST(v_quorum, 2);
  END IF;

  INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id)
  VALUES (p_solicitacao_id, v_uid)
  ON CONFLICT (solicitacao_id, user_id) DO NOTHING;

  -- Quem aprova só lê a própria assinatura; a contagem é do banco.
  v_assinaturas := private.conta_assinaturas(p_solicitacao_id, v_substituto);

  IF v_assinaturas < v_quorum THEN
    RETURN jsonb_build_object(
      'solicitacao_id', p_solicitacao_id,
      'status', 'pendente',
      'assinaturas', v_assinaturas,
      'quorum', v_quorum
    );
  END IF;

  PERFORM set_config('app.aprovacao_rpc', 'on', true);

  UPDATE public.contas_pagar
     SET aprovado_por = v_uid,
         updated_at = now()
   WHERE id = v_conta_pagar_id
  RETURNING fornecedor_nome INTO v_fornecedor;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;

  UPDATE public.solicitacoes_aprovacao
     SET status = 'aprovado',
         aprovado_por = v_uid,
         aprovado_em = now()
   WHERE id = p_solicitacao_id;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  PERFORM set_config('app.aprovacao_rpc', 'off', true);
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'solicitacao_inacessivel' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'solicitacao_id', p_solicitacao_id,
    'conta_pagar_id', v_conta_pagar_id,
    'fornecedor_nome', v_fornecedor,
    'status', 'aprovado',
    'aprovado_por', v_uid,
    'assinaturas', v_assinaturas,
    'quorum', v_quorum
  );
END
$function$;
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
CREATE OR REPLACE FUNCTION private.aplica_chave_pix_singu(p_singu_empresa_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE
  k private.singu_chaves_pix%ROWTYPE;
  f record;
  n integer := 0;
  c_singu constant uuid := '00000000-0000-0000-0000-000000000000';
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('singu_pix:' || p_singu_empresa_id, 0));
  SELECT * INTO k FROM private.singu_chaves_pix x
   WHERE x.singu_empresa_id = p_singu_empresa_id AND x.validada_em IS NOT NULL
   ORDER BY x.validada_em DESC, x.singu_chave_pix_id LIMIT 1;
  IF k.bloqueada_em IS NOT NULL OR EXISTS (
       SELECT 1 FROM private.singu_chaves_pix b
        WHERE b.singu_empresa_id = p_singu_empresa_id AND b.bloqueada_em >= k.validada_em
          AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave) = private.chave_pix_comparavel(k.chave_pix, k.tipo_chave)) THEN
    k := NULL;
  END IF;
  FOR f IN SELECT x.id, x.empresa_id FROM public.fornecedores x
            WHERE x.singu_empresa_id = p_singu_empresa_id AND x.empresa_id IS NOT NULL ORDER BY x.id FOR UPDATE LOOP
    UPDATE public.fornecedor_chaves_pix c
       SET status = 'revogada', revogada_em = now(),
           motivo_revogacao = COALESCE((SELECT 'Bloqueada no Singu: ' || COALESCE(b.motivo_bloqueio, 'sem motivo') FROM private.singu_chaves_pix b
                                         WHERE b.singu_empresa_id = p_singu_empresa_id AND b.bloqueada_em IS NOT NULL
                                           AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave) = private.chave_pix_comparavel(c.chave_pix, c.tipo_chave)
                                         ORDER BY b.bloqueada_em DESC LIMIT 1),
                                       'Substituída pela chave validada no Singu')
     WHERE c.fornecedor_id = f.id AND c.status <> 'revogada'
       AND ((c.singu_chave_pix_id IS NOT NULL AND c.singu_chave_pix_id IS DISTINCT FROM k.singu_chave_pix_id)
            OR (c.singu_chave_pix_id IS NULL AND k.singu_chave_pix_id IS NOT NULL)
            -- Cadastrada aqui, antes do vínculo, e bloqueada lá: é a mesma chave.
            OR (c.singu_chave_pix_id IS NULL AND EXISTS (
                  SELECT 1 FROM private.singu_chaves_pix b
                   WHERE b.singu_empresa_id = p_singu_empresa_id AND b.bloqueada_em IS NOT NULL
                     AND private.chave_pix_comparavel(b.chave_pix, b.tipo_chave) = private.chave_pix_comparavel(c.chave_pix, c.tipo_chave))));
    -- Chave sem titular: dado incompleto do Singu. Nao entra no vinculo e nao
    -- derruba o lote. Registra e segue.
    IF k.singu_chave_pix_id IS NOT NULL
       AND NOT private.titular_documento_valido(k.titular_documento) THEN
      RAISE WARNING 'Chave PIX % do Singu sem titular valido (fornecedor %): ficou de fora do vinculo',
        k.singu_chave_pix_id, f.id;
      CONTINUE;
    END IF;
    IF k.singu_chave_pix_id IS NOT NULL AND NOT EXISTS (
         SELECT 1 FROM public.fornecedor_chaves_pix c
          WHERE c.fornecedor_id = f.id AND c.singu_chave_pix_id = k.singu_chave_pix_id AND c.status <> 'revogada') THEN
      INSERT INTO public.fornecedor_chaves_pix
        (empresa_id, fornecedor_id, chave_pix, tipo_chave, titular_documento, status, cadastrada_por, cadastrada_em,
         video_validacao_ref, validada_por, validada_em, singu_chave_pix_id)
      VALUES (f.empresa_id, f.id, k.chave_pix, k.tipo_chave, k.titular_documento, 'validada', COALESCE(k.cadastrada_por, c_singu),
              COALESCE(k.cadastrada_em, k.validada_em), k.video_validacao_ref, COALESCE(k.validada_por, c_singu), k.validada_em, k.singu_chave_pix_id);
      UPDATE public.pagamento_solicitado_parcelas p
         SET pendencias = array_remove(p.pendencias, 'chave_pix_validada_ausente')
       WHERE p.fornecedor_id = f.id AND 'chave_pix_validada_ausente' = ANY (p.pendencias);
      n := n + 1;
    END IF;
  END LOOP;
  RETURN n;
END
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
CREATE OR REPLACE FUNCTION private.chaves_do_recebedor(p_fornecedor_id uuid, p_nome text, p_documento text, p_categoria_id uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH digitadas AS (
    SELECT v.chave
      FROM (VALUES (private.chave_documento(p_documento)),
                   ('nome:' || private.nome_normalizado(p_nome))) v(chave)
     WHERE v.chave IS NOT NULL
  ),
  cadastros AS (
    SELECT p_fornecedor_id AS id WHERE p_fornecedor_id IS NOT NULL
    UNION
    SELECT c.fornecedor_id FROM digitadas d JOIN private.fornecedor_chaves c ON c.chave = d.chave
  ),
  k AS (
    SELECT chave FROM digitadas
    UNION
    SELECT 'forn:' || x.id FROM cadastros x
    UNION
    SELECT c.chave FROM cadastros x JOIN private.fornecedor_chaves c ON c.fornecedor_id = x.id
    UNION   -- outro CNPJ da mesma empresa
    SELECT 'raiz:' || left(d.doc, 8) FROM (
      SELECT upper(regexp_replace(COALESCE(p_documento, ''), '[^0-9A-Za-z]', '', 'g')) AS doc
      UNION ALL
      SELECT upper(regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '[^0-9A-Za-z]', '', 'g'))
        FROM cadastros x JOIN public.fornecedores f ON f.id = x.id) d
     WHERE length(d.doc) = 14
    UNION   -- outro cadastro com a mesma chave PIX; a revogada continua dizendo quem recebia por ela
    SELECT 'pix:' || private.normalizar_chave_pix(c.chave_pix, c.tipo_chave)
      FROM cadastros x JOIN public.fornecedor_chaves_pix c ON c.fornecedor_id = x.id
    UNION
    SELECT 'tarifa-bancaria' WHERE private.categoria_sem_aprovacao(p_categoria_id)
  )
  SELECT COALESCE(
    (SELECT array_agg(chave ORDER BY chave) FROM k),
    ARRAY[CASE WHEN p_categoria_id IS NOT NULL AND private.exigencia_fornecedor_ligada('isencao', p_categoria_id)
               THEN 'categoria:' || p_categoria_id ELSE 'sem-identificacao' END])
$function$;
CREATE OR REPLACE FUNCTION private.contas_pagar_alcada_aprovacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_caixa numeric;          -- o que já saiu pelo caixa para esta conta
  v_dia_caixa date;
  v_conciliada boolean;
  v_saida numeric;          -- o que terá sido pago com esta gravação
  v_dia date;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_montante numeric;       -- o valor que precisa estar aprovado
  v_pix numeric;
  v_limite numeric;
  v_quorum integer;
  v_dispensa boolean;
  v_do_extrato numeric;     -- o que saiu pela conciliação com o extrato
  v_solicitacao_id uuid;
  v_solicitacao_status text;
  v_assinaturas integer;
BEGIN
  IF NOT private.sessao_da_api() THEN
    RETURN NEW;
  END IF;

  -- Só a RPC de aprovação grava aprovado_por, e com o próprio aprovador.
  IF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
     AND NOT (
       current_setting('app.aprovacao_rpc', true) IS NOT DISTINCT FROM 'on'
       AND NEW.aprovado_por IS NOT DISTINCT FROM v_uid
     ) THEN
    RAISE EXCEPTION 'aprovado_por só pode ser gravado pela aprovação formal do pagamento'
      USING ERRCODE = '42501',
            HINT = 'Use a solicitação de aprovação (aprovar_solicitacao_pagamento).';
  END IF;

  IF NOT ((NEW.status = 'pago' AND OLD.status IS DISTINCT FROM 'pago')
          OR (NEW.status = 'parcial' AND OLD.status IS DISTINCT FROM 'parcial'
              AND OLD.status IS DISTINCT FROM 'pago')
          OR COALESCE(NEW.valor_pago, 0) > COALESCE(OLD.valor_pago, 0)) THEN
    RETURN NEW;
  END IF;

  IF NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id
     OR (NEW.fornecedor_id IS NULL
         AND private.recebedor_digitado(NEW.fornecedor_nome, NEW.fornecedor_documento)
             IS DISTINCT FROM private.recebedor_digitado(OLD.fornecedor_nome, OLD.fornecedor_documento)) THEN
    RAISE EXCEPTION 'O fornecedor muda antes do pagamento, com nova aprovação'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.fornecedor_id IS NULL AND private.troca_para_dispensada(OLD.categoria_id, NEW.categoria_id) THEN
    RAISE EXCEPTION 'A categoria muda antes do pagamento, com nova aprovação'
      USING ERRCODE = '42501';
  END IF;
  PERFORM private.trava_chaves(private.chaves_do_recebedor(
    NEW.fornecedor_id, NEW.fornecedor_nome, NEW.fornecedor_documento, NEW.categoria_id));

  SELECT COALESCE(sum(m.valor), 0),
         (array_agg(m.data_movimentacao::date ORDER BY m.created_at DESC, m.id DESC))[1],
         COALESCE(bool_or(m.origem = 'conciliacao'), false),
         COALESCE(sum(m.valor) FILTER (WHERE m.origem = 'conciliacao'), 0)
    INTO v_caixa, v_dia_caixa, v_conciliada, v_do_extrato
    FROM public.movimentacoes m
   WHERE m.conta_pagar_id = NEW.id AND m.tipo = 'saida' AND m.deleted_at IS NULL;

  -- Com lançamento no caixa, a compensação da conciliação não é dinheiro que saiu.
  v_saida := GREATEST(v_caixa, COALESCE(NEW.valor_pago, 0)
    - CASE WHEN v_caixa > 0 THEN abs(COALESCE(NEW.valor_ajuste_conciliacao, 0)) ELSE 0 END);

  -- Juros e multa entram pela conciliação com o extrato; fora dela, só até o saldo.
  IF NOT v_conciliada AND v_saida > NEW.valor + 0.01 THEN
    RAISE EXCEPTION 'Pagamento maior que o saldo da conta'
      USING ERRCODE = '42501',
            DETAIL = format('conta_pagar %s: valor %s, pagamento %s', NEW.id, NEW.valor, v_saida);
  END IF;

  v_dia := COALESCE(v_dia_caixa,
                    CASE WHEN NEW.data_pagamento IS DISTINCT FROM OLD.data_pagamento THEN NEW.data_pagamento END,
                    v_hoje);
  IF v_dia > v_hoje THEN
    RAISE EXCEPTION 'A data do pagamento não pode ser futura' USING ERRCODE = '42501';
  END IF;
  -- Data anterior é só informação, e pede motivo: entra pelo registro de pagamento, que o guarda.
  IF v_dia < v_hoje AND v_uid IS NOT NULL AND v_caixa = 0 THEN
    RAISE EXCEPTION 'Data anterior a hoje só pela tela de pagamento, com o motivo' USING ERRCODE = '42501';
  END IF;
  NEW.data_pagamento := COALESCE(NEW.data_pagamento, v_dia);
  v_montante := GREATEST(OLD.valor, NEW.valor, v_saida);

  -- PIX reservado já passou pela alçada em reservar_pix_fornecedor. A baixa que o
  -- servidor registra depois vale até o valor enviado.
  IF v_uid IS NULL THEN
    SELECT COALESCE(sum(t.valor), 0) INTO v_pix
      FROM public.asaas_transfers t
     WHERE t.conta_pagar_id = NEW.id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED');
    IF v_pix > 0
       AND v_pix + 0.01 >= (CASE WHEN NEW.status = 'pago' THEN GREATEST(NEW.valor, v_saida) ELSE v_saida END) THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Todo pagamento passa pela alçada. A tarifa bancária, só quando ela ou a soma do dia passa
  -- do limite.
  v_dispensa := private.dispensa_aprovacao(NEW.id, NEW.fornecedor_id, NEW.categoria_id);
  IF (NOT v_dispensa
      OR private.valor_para_alcada(NEW.id, v_montante, v_dia) > private.alcada_limite_analista())
     AND NOT private.pagamento_na_alcada(NEW.id, v_montante, v_dia) THEN
    RAISE EXCEPTION '%', CASE
        WHEN v_dispensa THEN 'Pagamento acima da alçada exige aprovação'
        WHEN NEW.fornecedor_id IS NULL
         AND private.situacao_do_cadastro(NEW.id, NULL, NEW.categoria_id) IN ('ok', 'isento')
          THEN 'Pagamento exige aprovação na alçada'
        ELSE 'Pagamento a fornecedor exige aprovação na alçada' END
      USING ERRCODE = '42501',
            DETAIL = format(
              'conta_pagar %s: valor %s; até R$ %s aprova o analista financeiro, acima a Diretora Financeira ou um sócio (contam a ordem de compra e o que soma para quem recebe, no dia e em sete dias)',
              NEW.id, v_montante, private.alcada_limite_analista()),
            HINT = 'Peça nova aprovação: o valor, o fornecedor ou a soma para quem recebe mudou. Com juros ou multa, corrija antes o valor da conta.';
  END IF;

  -- Quem pediu não registra a saída do dinheiro. A conciliação só confirma o que o extrato mostra, e
  -- só até o valor dele. "Pago" sem dizer o valor é a conta inteira.
  IF NOT v_dispensa
     AND NOT (v_do_extrato > 0 AND v_do_extrato + 0.01 >= GREATEST(v_saida,
              CASE WHEN NEW.status = 'pago' THEN NEW.valor - abs(COALESCE(NEW.valor_ajuste_conciliacao, 0)) ELSE 0 END))
     AND private.pediu_e_quer_pagar(NEW.id, v_uid) THEN
    RAISE EXCEPTION 'Quem pediu o pagamento não pode pagar'
      USING ERRCODE = '42501', HINT = 'Outra pessoa do Financeiro registra este pagamento.';
  END IF;

  -- Mesma faixa da RPC: a mais alta cujo piso <= valor (empresa antes da
  -- global). O limite abaixo e o piso da faixa aplicavel: conta sem faixa
  -- ativa nao exige solicitacao de aprovacao.
  SELECT COALESCE(cf.valor_minimo_aprovacao, 0),
         private.quorum_aprovacao(NEW.empresa_id, v_montante)
    INTO v_limite, v_quorum
  FROM public.configuracoes_aprovacao cf
  WHERE cf.ativo IS TRUE
    AND (cf.empresa_id IS NULL OR cf.empresa_id = NEW.empresa_id)
  ORDER BY COALESCE(cf.empresa_id = NEW.empresa_id, false) DESC,
           (cf.valor_minimo_aprovacao IS NULL OR cf.valor_minimo_aprovacao <= v_montante) DESC,
           CASE WHEN cf.valor_minimo_aprovacao IS NULL OR cf.valor_minimo_aprovacao <= v_montante
                THEN cf.valor_minimo_aprovacao END DESC NULLS LAST,
           cf.valor_minimo_aprovacao ASC NULLS LAST
  LIMIT 1;

  IF NOT FOUND OR v_montante < v_limite THEN
    RETURN NEW;
  END IF;

  -- DESC sem NULLS LAST: mesma ordem do .order('solicitado_em', desc) do
  -- PostgREST usado pelo diálogo.
  SELECT s.id, s.status
    INTO v_solicitacao_id, v_solicitacao_status
  FROM public.solicitacoes_aprovacao s
  WHERE s.conta_pagar_id = NEW.id
  ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC
  LIMIT 1;

  IF v_solicitacao_status = 'aprovado' THEN
    -- Vale a assinatura de quem não pediu nem lançou, e até o valor que a pessoa viu.
    SELECT count(DISTINCT a.user_id)::int
      INTO v_assinaturas
    FROM public.aprovacao_assinaturas a
    JOIN public.solicitacoes_aprovacao s ON s.id = a.solicitacao_id
    WHERE a.solicitacao_id = v_solicitacao_id
      AND a.user_id IS DISTINCT FROM s.user_id
      AND a.user_id IS DISTINCT FROM s.solicitado_por
      AND a.user_id IS DISTINCT FROM NEW.user_id
      AND v_montante <= COALESCE(a.valor_assinado, 0) + 0.01;

    IF v_assinaturas >= v_quorum THEN
      RETURN NEW;
    END IF;
  END IF;

  RAISE EXCEPTION 'Pagamento acima da alçada exige aprovação'
    USING ERRCODE = '42501',
          DETAIL = format(
            'conta_pagar %s: valor %s >= alçada %s; solicitação mais recente: %s',
            NEW.id, v_montante, v_limite,
            COALESCE(v_solicitacao_status, 'nenhuma')
          );
END
$function$;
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
CREATE OR REPLACE FUNCTION private.dispensa_aprovacao(p_conta_pagar_id uuid, p_fornecedor_id uuid, p_categoria_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p_fornecedor_id IS NULL
     AND private.categoria_sem_aprovacao(p_categoria_id)
     AND NOT EXISTS (SELECT 1 FROM public.devolucoes_sinal d WHERE d.conta_pagar_id = p_conta_pagar_id)
     AND NOT EXISTS (SELECT 1 FROM private.contas_dispensadas_depois x WHERE x.conta_pagar_id = p_conta_pagar_id)
     -- Nome ou documento de fornecedor cadastrado: é pagamento a fornecedor, não tarifa.
     AND NOT EXISTS (SELECT 1 FROM public.contas_pagar c,
                            unnest(private.chaves_do_recebedor(NULL, c.fornecedor_nome, c.fornecedor_documento, NULL)) k
                      WHERE c.id = p_conta_pagar_id AND k LIKE 'forn:%')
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
CREATE OR REPLACE FUNCTION private.pagamento_manual_exige_comprovante()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_ultimo_pagamento timestamptz;
  v_tem_comprovante  boolean;
BEGIN
  IF NEW.tipo IS DISTINCT FROM 'saida'
     OR NEW.conta_pagar_id IS NULL
     OR NEW.origem IS DISTINCT FROM 'manual'
     OR NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF private.dia_do_lancamento(NEW.data_movimentacao) < (now() AT TIME ZONE 'America/Sao_Paulo')::date
     AND length(btrim(COALESCE(NEW.observacoes, ''))) < 5 THEN
    RAISE EXCEPTION 'Diga por que a data é anterior a hoje'
      USING ERRCODE = '22023', HINT = 'Escreva o motivo nas observações do pagamento.';
  END IF;

  -- Dois pagamentos simultâneos da mesma conta não gastam o mesmo comprovante.
  PERFORM pg_advisory_xact_lock(hashtextextended('comprovante_pagamento:' || NEW.conta_pagar_id::text, 0));

  SELECT max(m.created_at) INTO v_ultimo_pagamento
    FROM public.movimentacoes m
   WHERE (m.conta_pagar_id = NEW.conta_pagar_id OR m.conta_pagar_desfeita_id = NEW.conta_pagar_id)
     AND m.tipo = 'saida'
     AND m.origem = 'manual'
     AND m.deleted_at IS NULL
     AND m.id IS DISTINCT FROM NEW.id;

  SELECT EXISTS (
    SELECT 1
      FROM public.anexos_financeiros a
     WHERE a.entidade_id = NEW.conta_pagar_id
       AND a.entidade_tipo IN ('contas_pagar', 'conta_pagar')
       AND a.finalidade = 'comprovante_pagamento'
       AND a.storage_path IS NOT NULL
       AND (v_ultimo_pagamento IS NULL OR a.created_at > v_ultimo_pagamento)
       AND EXISTS (
         SELECT 1 FROM storage.objects o
          WHERE o.bucket_id = 'financeiro' AND o.name = a.storage_path
       )
  ) INTO v_tem_comprovante;

  IF NOT v_tem_comprovante THEN
    RAISE EXCEPTION 'Pagamento manual só fecha com comprovante: anexe o comprovante deste pagamento (PDF ou imagem) à conta e registre de novo'
      USING ERRCODE = '23514',
            HINT = 'Cada pagamento manual, inclusive parcial, exige um comprovante anexado depois do pagamento anterior. Se o pagamento não saiu, registre como "não realizado" com o motivo.';
  END IF;
  RETURN NEW;
END
$function$;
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
CREATE OR REPLACE FUNCTION private.saldo_ajustavel(p pagamento_solicitado_parcelas, c contas_pagar)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT p.gatilho IN ('entrada', 'triagem_aprovada', 'recebimento_conferido')
     AND c.status IN ('pendente', 'vencido', 'parcial')
     AND private.ja_saiu(c.id, c.valor_pago) <= COALESCE(c.valor_pago, 0)
$function$;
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
CREATE OR REPLACE FUNCTION private.valor_para_alcada(p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL::date)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT GREATEST(
    p_valor + COALESCE(sum(q.valor) FILTER (WHERE q.no_dia), 0),
    p_valor + COALESCE(sum(q.valor) FILTER (WHERE q.na_semana), 0),
    (SELECT COALESCE(sum(p.valor_solicitado), 0) FROM public.pagamento_solicitado_parcelas p
      WHERE p.supply_pedido_compra_id = (SELECT x.supply_pedido_compra_id FROM public.pagamento_solicitado_parcelas x
                                          WHERE x.conta_pagar_id = p_conta_pagar_id LIMIT 1)))
    FROM private.contas_que_somam(p_conta_pagar_id, p_dia) q
$function$;
CREATE OR REPLACE FUNCTION public.situacao_aprovacao_conta(p_conta_pagar_id uuid, p_dia date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_conta public.contas_pagar%ROWTYPE;
  v_na_alcada numeric;
  v_exige boolean;
  v_ausente jsonb := private.titulares_fora(p_conta_pagar_id);
  v_solicitacao uuid;
BEGIN
  SELECT * INTO v_conta FROM public.contas_pagar WHERE id = p_conta_pagar_id;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_conta.empresa_id) THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;
  v_na_alcada := private.valor_para_alcada(v_conta.id, v_conta.valor, p_dia);
  v_exige := NOT private.dispensa_aprovacao(v_conta.id, v_conta.fornecedor_id, v_conta.categoria_id)
          OR v_na_alcada > private.alcada_limite_analista();
  SELECT x.id INTO v_solicitacao FROM public.solicitacoes_aprovacao x WHERE x.conta_pagar_id = v_conta.id
   ORDER BY x.solicitado_em DESC, x.created_at DESC, x.id DESC LIMIT 1;
  RETURN jsonb_build_object(
    'exige', v_exige,
    'liberada', CASE WHEN v_exige THEN private.pagamento_na_alcada(v_conta.id, v_conta.valor, p_dia) END,
    'valor_na_alcada', v_na_alcada,
    'limite_analista', private.alcada_limite_analista(),
    'cadastro', private.situacao_do_cadastro(v_conta.id, v_conta.fornecedor_id, v_conta.categoria_id),
    -- As contas que somam com esta para quem recebe, para quem aprova ver a lista junta.
    'somam', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('descricao', c.descricao, 'fornecedor', c.fornecedor_nome, 'valor', q.valor, 'vencimento', c.data_vencimento, 'pago', c.status IN ('pago', 'parcial'))
                       ORDER BY c.data_vencimento, c.created_at)
        FROM private.contas_que_somam(v_conta.id, p_dia) q JOIN public.contas_pagar c ON c.id = q.conta_pagar_id
       WHERE public.empresa_acessivel(c.empresa_id)), '[]'::jsonb),
    'eu_pedi', v_exige AND private.pediu_e_quer_pagar(v_conta.id, auth.uid()),
    'titular_ausente', v_ausente,
    'libera_em', private.dupla_libera_em(v_solicitacao, v_na_alcada),
    -- Só interessa com a titular ausente: quem pode assinar esta conta, dois a dois.
    'substitutos', CASE WHEN v_ausente IS NOT NULL THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object('nome', COALESCE(p.full_name, p.email), 'eu', x.id = auth.uid()) ORDER BY COALESCE(p.full_name, p.email))
        FROM private.substitutos_da_conta(v_conta.id) x(id) LEFT JOIN public.profiles p ON p.id = x.id), '[]'::jsonb) END,
    'assinaturas', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('nome', COALESCE(p.full_name, p.email), 'em', a.assinado_em, 'como', a.como, 'eu', a.user_id = auth.uid()) ORDER BY a.assinado_em)
        FROM public.aprovacao_assinaturas a LEFT JOIN public.profiles p ON p.id = a.user_id
       WHERE a.solicitacao_id = v_solicitacao), '[]'::jsonb));
END
$function$;
DROP TRIGGER IF EXISTS "trg_contas_pagar_fornecedor_cadastrado" ON contas_pagar;
CREATE TRIGGER trg_contas_pagar_fornecedor_cadastrado AFTER UPDATE OF status, valor_pago ON public.contas_pagar FOR EACH ROW WHEN (((new.valor > (0)::numeric) AND ((((new.status)::text = ANY (ARRAY[('pago'::character varying)::text, ('parcial'::character varying)::text])) AND ((old.status)::text IS DISTINCT FROM (new.status)::text) AND ((old.status)::text IS DISTINCT FROM 'pago'::text)) OR (COALESCE(new.valor_pago, (0)::numeric) > COALESCE(old.valor_pago, (0)::numeric))))) EXECUTE FUNCTION private.contas_pagar_fornecedor_cadastrado();
DROP TRIGGER IF EXISTS "trg_contas_pagar_reabre_alcada" ON contas_pagar;
CREATE TRIGGER trg_contas_pagar_reabre_alcada AFTER UPDATE ON public.contas_pagar FOR EACH ROW WHEN ((((old.status)::text = ANY (ARRAY[('pendente'::character varying)::text, ('vencido'::character varying)::text, ('parcial'::character varying)::text])) AND ((new.valor > old.valor) OR (new.fornecedor_id IS DISTINCT FROM old.fornecedor_id) OR ((new.fornecedor_id IS NULL) AND ((new.fornecedor_nome IS DISTINCT FROM old.fornecedor_nome) OR (new.fornecedor_documento IS DISTINCT FROM old.fornecedor_documento) OR (new.categoria_id IS DISTINCT FROM old.categoria_id)))))) EXECUTE FUNCTION private.contas_pagar_reabre_alcada();
DROP INDEX IF EXISTS public."compras_encerradas_empresa";
DROP INDEX IF EXISTS public."evento_inbox_singu_empresa";
DROP INDEX IF EXISTS public."exigencia_fornecedor_registro_chave";
DROP INDEX IF EXISTS public."movimentacoes_conta_desfeita";
DROP INDEX IF EXISTS public."pagamentos_desfeitos_empresa";
DROP INDEX IF EXISTS public."pagamentos_sem_cadastro_empresa";
COMMIT;

DO $guarda$
DECLARE v_n bigint;
BEGIN
  IF to_regclass('public.pagamentos_desfeitos') IS NOT NULL THEN
    EXECUTE 'SELECT count(*) FROM public.pagamentos_desfeitos' INTO v_n;
    IF v_n > 0 THEN
      RAISE EXCEPTION 'pagamentos_desfeitos tem % linha(s). NAO derruba tabela com dado.', v_n;
    END IF;
  END IF;
END
$guarda$;

DROP FUNCTION IF EXISTS public.pagamentos_da_conta(uuid);
DROP FUNCTION IF EXISTS public.decidir_desfazer_pagamento(uuid, boolean, text);
DROP FUNCTION IF EXISTS public.pedir_desfazer_pagamento(uuid, text);
DROP FUNCTION IF EXISTS private.impedimento_desfazer(uuid);
DROP FUNCTION IF EXISTS private.valor_para_alcada(uuid, numeric, boolean);
DROP FUNCTION IF EXISTS private.valor_para_alcada(uuid, numeric);
DROP FUNCTION IF EXISTS private.dia_do_lancamento(timestamptz);

DROP TRIGGER IF EXISTS trg_movimentacao_desfeita_protegida ON public.movimentacoes;
DROP FUNCTION IF EXISTS private.movimentacao_desfeita_protegida();
DROP TABLE IF EXISTS public.pagamentos_desfeitos;
DROP INDEX IF EXISTS public.movimentacoes_conta_desfeita;
DROP INDEX IF EXISTS public.movimentacoes_estorno_unico;

COMMIT;
