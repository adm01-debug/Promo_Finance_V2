-- Saldo do fabricado só é liberado com a compra completa.
--
-- A triagem avisa por lote, e "total" quer dizer que aquele lote foi todo liberado: 60 peças
-- aprovadas de uma compra de 100 também chegam como total. Agora a parcela que espera a
-- triagem só é liberada quando a última triagem da compra é total e a soma das aprovadas
-- cobre a quantidade comprada.
--
-- A quantidade vem do Promo Supply, no pedido de pagamento (compra.quantidade_total). Sem
-- ela, a parcela fica retida e o motivo aparece em `pendencias`. Os outros gatilhos não mudam.

CREATE OR REPLACE FUNCTION private.numero_ou_zero(p text)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT CASE WHEN p ~ '^[0-9]+([.][0-9]+)?$' THEN p::numeric WHEN p IS NOT NULL THEN 0 END
$function$;

-- Por que a parcela continua retida; nulo = pode liberar.
CREATE OR REPLACE FUNCTION private.saldo_retido(p_oc uuid, p_gatilho text, p_compra jsonb DEFAULT NULL)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH triagens AS (
    -- A mesma triagem reenviada vale uma vez, na versão mais nova.
    SELECT DISTINCT ON (k.chave) i.ocorrido_em, i.dados ->> 'liberacao' AS liberacao,
           LEAST(private.numero_ou_zero(i.dados ->> 'quantidade_aprovada'),
                 COALESCE(private.numero_ou_zero(NULLIF(i.dados ->> 'quantidade_liberada', '')),
                          private.numero_ou_zero(i.dados ->> 'quantidade_aprovada'))) AS aprovada
      FROM public.evento_inbox i,
           LATERAL (SELECT COALESCE(i.dados ->> 'estoki_triagem_id', i.ids ->> 'estoki_triagem_id',
                                    (i.dados ->> 'lote') || '|' || (i.dados ->> 'aprovado_em'),
                                    i.evento_id::text)) k(chave)
     WHERE private.gatilho_do_evento(i.tipo) = 'triagem_aprovada'
       AND private.oc_do_evento(i.ids, i.dados) = p_oc
     ORDER BY k.chave, i.ocorrido_em DESC, i.recebido_em DESC
  ),
  resumo AS (
    SELECT count(*) AS n, COALESCE(sum(aprovada), 0) AS aprovada,
           (array_agg(liberacao ORDER BY ocorrido_em DESC))[1] AS ultima
      FROM triagens
  ),
  compra AS (
    SELECT private.numero_ou_zero(COALESCE(p_compra ->> 'quantidade_total', (
             SELECT i.dados #>> '{compra,quantidade_total}' FROM public.evento_inbox i
              WHERE i.tipo = 'pagamento.solicitado' AND private.oc_do_evento(i.ids, i.dados) = p_oc
              ORDER BY i.ocorrido_em DESC, i.recebido_em DESC LIMIT 1))) AS quantidade
  )
  SELECT CASE
    WHEN p_gatilho IS DISTINCT FROM 'triagem_aprovada' THEN NULL
    WHEN r.n = 0 THEN 'sem_triagem'
    WHEN r.ultima IS DISTINCT FROM 'total' THEN 'triagem_parcial'
    WHEN COALESCE(c.quantidade, 0) <= 0 THEN 'quantidade_da_compra_nao_informada'
    WHEN r.aprovada < c.quantidade THEN 'compra_incompleta'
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
  v_retido text := private.saldo_retido(p_oc, p_gatilho);
  c_motivos constant text[] := ARRAY['triagem_parcial', 'quantidade_da_compra_nao_informada', 'compra_incompleta'];
BEGIN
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
REVOKE ALL ON FUNCTION private.saldo_retido(uuid, text, jsonb), private.numero_ou_zero(text),
  private.liberar_parcelas(uuid, uuid, text) FROM PUBLIC, anon, authenticated;

-- Segunda porta: a triagem chegou antes do pedido de pagamento. Mesma regra.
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
    IF v_retido <> 'sem_triagem' THEN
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

  RETURN jsonb_build_object('oc', v_oc, 'criadas', v_criadas, 'ja_existiam', v_ja_existiam);
END
$function$;
