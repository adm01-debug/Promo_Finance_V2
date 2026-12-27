-- O que soma para quem recebe conta pelo registro no servidor, no dia e em sete dias (E708).
--
-- Decisão do dono, 27/12/2026. Antes a soma olhava a data que a pessoa informava: o segundo pagamento
-- do dia, com a data de ontem, não somava. Agora conta quando o pagamento foi registrado. A data
-- anterior continua aceita, só como informação e com o motivo.
-- Sem pedido de compra por trás, somam também os sete dias: notas divididas vão juntas para quem
-- aprova acima do limite. Somam cadastros com a mesma raiz de CNPJ ou a mesma chave PIX.

-- 1. Quando o dinheiro foi registrado, pela hora do banco ------------------------------------------------
CREATE TABLE IF NOT EXISTS private.saidas_registradas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conta_pagar_id uuid NOT NULL REFERENCES public.contas_pagar(id) ON DELETE CASCADE,
  valor numeric NOT NULL CHECK (valor > 0),
  data_informada date,
  registrado_por uuid,
  registrado_em timestamptz NOT NULL DEFAULT clock_timestamp()
);
COMMENT ON TABLE private.saidas_registradas IS 'Cada pagamento registrado, com a hora do servidor. Só cresce; a data informada pela pessoa é informação.';
CREATE INDEX IF NOT EXISTS saidas_registradas_conta ON private.saidas_registradas (conta_pagar_id);
CREATE INDEX IF NOT EXISTS saidas_registradas_em ON private.saidas_registradas (registrado_em);
REVOKE ALL ON private.saidas_registradas FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.registra_saida()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_antes numeric := GREATEST(COALESCE(OLD.valor_pago, 0), CASE WHEN OLD.status = 'pago' THEN OLD.valor ELSE 0 END);
  v_depois numeric := GREATEST(COALESCE(NEW.valor_pago, 0), CASE WHEN NEW.status = 'pago' THEN NEW.valor ELSE 0 END);
BEGIN
  IF v_depois > v_antes THEN
    INSERT INTO private.saidas_registradas (conta_pagar_id, valor, data_informada, registrado_por)
    VALUES (NEW.id, v_depois - v_antes, NEW.data_pagamento, auth.uid());
  END IF;
  RETURN NULL;
END
$function$;
REVOKE ALL ON FUNCTION private.registra_saida() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_registra_saida ON public.contas_pagar;
CREATE TRIGGER trg_registra_saida AFTER UPDATE OF status, valor_pago ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION private.registra_saida();

-- O que já foi pago entra com a hora do lançamento no caixa; sem caixa, com a da última mudança.
INSERT INTO private.saidas_registradas (conta_pagar_id, valor, data_informada, registrado_em)
SELECT c.id, GREATEST(COALESCE(c.valor_pago, 0), CASE WHEN c.status = 'pago' THEN c.valor ELSE 0 END), c.data_pagamento,
       COALESCE((SELECT max(m.created_at) FROM public.movimentacoes m WHERE m.conta_pagar_id = c.id AND m.tipo = 'saida'), c.updated_at, now())
  FROM public.contas_pagar c
 WHERE GREATEST(COALESCE(c.valor_pago, 0), CASE WHEN c.status = 'pago' THEN c.valor ELSE 0 END) > 0
   AND NOT EXISTS (SELECT 1 FROM private.saidas_registradas s WHERE s.conta_pagar_id = c.id);

-- Quantos dias somam, contando o próprio. Vale a linha mais nova.
INSERT INTO public.parametros_pagamento (chave, valor, motivo)
SELECT 'soma_dias', 7, 'Pagamentos sem pedido de compra para quem recebe somam nesta janela (decisão do dono, 27/12/2026)'
 WHERE NOT EXISTS (SELECT 1 FROM public.parametros_pagamento p WHERE p.chave = 'soma_dias');

-- 2. Quem recebe: também pela raiz do CNPJ e pela chave PIX ------------------------------------------------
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

-- Tem pedido por trás: compra do Supply, devolução de sinal, ou categoria dispensada (tributo, salário).
-- Várias compras na semana não são divisão de pagamento.
CREATE OR REPLACE FUNCTION private.tem_lastro(p_conta_pagar_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.pagamento_solicitado_parcelas p WHERE p.conta_pagar_id = p_conta_pagar_id)
      OR EXISTS (SELECT 1 FROM public.devolucoes_sinal d WHERE d.conta_pagar_id = p_conta_pagar_id)
      OR EXISTS (SELECT 1 FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id AND c.fornecedor_id IS NULL
                    AND private.situacao_do_cadastro(c.id, NULL, c.categoria_id) = 'isento')
$function$;

-- 3. As outras contas que somam com esta ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.contas_que_somam(p_conta_pagar_id uuid, p_dia date DEFAULT NULL)
RETURNS TABLE (conta_pagar_id uuid, valor numeric, no_dia boolean, na_semana boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH conta AS (
    SELECT c.id, c.data_vencimento AS vence, private.tem_lastro(c.id) AS lastro, h.hoje,
           GREATEST(private.parametro_pagamento('soma_dias')::int - 1, 0) AS n,
           LEAST(COALESCE(p_dia, h.hoje), h.hoje) AS dia,
           private.chaves_do_recebedor(c.fornecedor_id, c.fornecedor_nome, c.fornecedor_documento, c.categoria_id) AS chaves
      FROM public.contas_pagar c, (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS hoje) h
     WHERE c.id = p_conta_pagar_id
  ),
  -- Só o que vence perto, ou de que saiu dinheiro há pouco.
  candidatas AS (
    SELECT o.id FROM conta k JOIN public.contas_pagar o ON o.data_vencimento BETWEEN k.vence - k.n AND k.vence + k.n
    UNION
    SELECT s.conta_pagar_id FROM conta k JOIN private.saidas_registradas s
        ON s.registrado_em >= ((k.hoje - k.n)::timestamp AT TIME ZONE 'America/Sao_Paulo')
    UNION
    SELECT o.id FROM conta k JOIN public.contas_pagar o ON o.data_pagamento BETWEEN k.hoje - k.n AND k.hoje OR o.data_pagamento BETWEEN k.dia - k.n AND k.dia
    UNION
    SELECT COALESCE(x.conta_pagar_id, x.conta_pagar_desfeita_id) FROM conta k JOIN public.movimentacoes x
        ON x.data_movimentacao >= k.dia - k.n - 1 AND x.data_movimentacao < k.hoje + 2 AND x.tipo = 'saida'
       AND COALESCE(x.conta_pagar_id, x.conta_pagar_desfeita_id) IS NOT NULL
    UNION
    SELECT x.conta_pagar_id FROM conta k JOIN public.asaas_transfers x
        ON x.created_at >= ((k.hoje - k.n)::timestamp AT TIME ZONE 'America/Sao_Paulo') AND x.conta_pagar_id IS NOT NULL
  ),
  -- Quem recebe é descoberto uma vez por recebedor, não por conta.
  recebedores AS MATERIALIZED (
    SELECT DISTINCT o.fornecedor_id, o.fornecedor_nome, o.fornecedor_documento, o.categoria_id
      FROM candidatas x JOIN public.contas_pagar o ON o.id = x.id
  ),
  mesmos AS MATERIALIZED (
    SELECT r.* FROM recebedores r, conta k
     WHERE private.chaves_do_recebedor(r.fornecedor_id, r.fornecedor_nome, r.fornecedor_documento, r.categoria_id) && k.chaves
  ),
  outras AS (
    SELECT o.id, k.vence, k.dia, k.hoje, k.lastro, k.n, o.data_vencimento,
           GREATEST(o.valor, COALESCE(o.valor_pago, 0), COALESCE(m.total, 0), COALESCE(t.total, 0)) AS valor,
           (o.deleted_at IS NULL AND o.status <> 'cancelado') AS em_uso,
           (COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial') OR COALESCE(m.total, 0) > 0 OR COALESCE(t.total, 0) > 0) AS saiu,
           -- Os dias em que saiu dinheiro: o do registro, que vale, e o informado, que também conta.
           (ARRAY(SELECT (s.registrado_em AT TIME ZONE 'America/Sao_Paulo')::date FROM private.saidas_registradas s WHERE s.conta_pagar_id = o.id)
            || COALESCE(m.dias, '{}') || COALESCE(t.dias, '{}')
            || CASE WHEN COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial') THEN ARRAY[o.data_pagamento] ELSE '{}' END) AS dias
      FROM conta k
      JOIN public.contas_pagar o
        ON o.id <> k.id AND o.id IN (SELECT id FROM candidatas)
      JOIN mesmos r ON r.fornecedor_id IS NOT DISTINCT FROM o.fornecedor_id AND r.fornecedor_nome IS NOT DISTINCT FROM o.fornecedor_nome
       AND r.fornecedor_documento IS NOT DISTINCT FROM o.fornecedor_documento AND r.categoria_id IS NOT DISTINCT FROM o.categoria_id
      LEFT JOIN LATERAL (
        SELECT GREATEST(sum(x.valor) FILTER (WHERE x.deleted_at IS NULL), max(x.valor)) AS total,
               array_agg(private.dia_do_lancamento(x.data_movimentacao)) AS dias
          FROM public.movimentacoes x
         WHERE (x.conta_pagar_id = o.id OR x.conta_pagar_desfeita_id = o.id) AND x.tipo = 'saida'
           AND (x.deleted_at IS NULL OR x.origem IS DISTINCT FROM 'conciliacao')) m ON true
      LEFT JOIN LATERAL (
        SELECT sum(x.valor) AS total, array_agg((x.created_at AT TIME ZONE 'America/Sao_Paulo')::date) AS dias
          FROM public.asaas_transfers x
         WHERE x.conta_pagar_id = o.id AND COALESCE(x.status, '') NOT IN ('FAILED', 'CANCELLED')) t ON true
  ),
  marcadas AS (
    SELECT o.id, o.valor,
           (o.dias && ARRAY[o.dia, o.hoje]) OR (o.data_vencimento = o.vence AND (o.em_uso OR o.saiu)) AS no_dia,
           NOT o.lastro AND NOT private.tem_lastro(o.id)
             AND ((o.em_uso AND o.data_vencimento BETWEEN o.vence - o.n AND o.vence + o.n)
                  OR EXISTS (SELECT 1 FROM unnest(o.dias) d WHERE d BETWEEN o.hoje - o.n AND o.hoje OR d BETWEEN o.dia - o.n AND o.dia)) AS na_semana
      FROM outras o
  )
  SELECT q.id, q.valor, COALESCE(q.no_dia, false), COALESCE(q.na_semana, false) FROM marcadas q WHERE q.no_dia OR q.na_semana
$function$;

-- O que conta na alçada: o maior entre a conta com a soma do dia, a conta com a soma da semana e a ordem
-- de compra inteira. A data informada só acrescenta o dia dela; nunca tira o de hoje.
CREATE OR REPLACE FUNCTION private.valor_para_alcada(p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL)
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
REVOKE ALL ON FUNCTION private.tem_lastro(uuid), private.contas_que_somam(uuid, date) FROM PUBLIC, anon, authenticated;

-- 4. Data anterior a hoje pede motivo ----------------------------------------------------------------------------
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

-- 5. Os textos, o que a tela mostra e o saldo livre para o PIX (o que já foi pago mais o PIX a caminho) ------------------------------------------------------------------------------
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

CREATE OR REPLACE FUNCTION public.reservar_pix_fornecedor(p_user_id uuid, p_empresa_id uuid, p_conta_pagar_id uuid, p_valor numeric, p_idempotency_key text, p_chave_informada text DEFAULT NULL::text, p_descricao text DEFAULT NULL::text, p_confirmar_duplicado boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_existente public.asaas_transfers%ROWTYPE;
  v_reserva public.asaas_transfers%ROWTYPE;
  v_conta record;
  v_chave public.fornecedor_chaves_pix%ROWTYPE;
  v_cnpj text;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_duplicado boolean;
  v_gatilho text;
BEGIN
  IF p_user_id IS NULL OR p_empresa_id IS NULL OR p_conta_pagar_id IS NULL
     OR btrim(coalesce(p_idempotency_key, '')) = '' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'dados_incompletos',
      'mensagem', 'Informe a conta a pagar, a empresa e a chave de idempotência.');
  END IF;

  -- Idempotência: a mesma chave devolve a reserva existente, sem novo PIX.
  SELECT * INTO v_existente
    FROM public.asaas_transfers t
   WHERE t.empresa_id = p_empresa_id AND t.idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('liberado', true, 'nova', false, 'reserva', to_jsonb(v_existente));
  END IF;

  SELECT cp.id, cp.empresa_id, cp.fornecedor_id, cp.valor, cp.valor_pago, cp.status, cp.deleted_at
    INTO v_conta
    FROM public.contas_pagar cp
   WHERE cp.id = p_conta_pagar_id
     FOR UPDATE;   -- quem cancela a liberação espera, e o PIX lê a aprovação já decidida

  IF NOT FOUND OR v_conta.deleted_at IS NOT NULL OR v_conta.empresa_id IS DISTINCT FROM p_empresa_id THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_nao_encontrada',
      'mensagem', 'Conta a pagar não encontrada nesta empresa.');
  END IF;

  IF v_conta.fornecedor_id IS NULL THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_sem_fornecedor',
      'mensagem', 'O PIX só sai para conta a pagar de fornecedor cadastrado.');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('pix_fornecedor:' || v_conta.fornecedor_id::text, 0));
  PERFORM private.trava_fornecedor(v_conta.fornecedor_id);

  IF v_conta.status IN ('pago', 'cancelado') THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_encerrada',
      'mensagem', 'Esta conta já está paga ou cancelada.');
  END IF;

  -- EX-02: mesmo gate do trigger trg_contas_pagar_parcela_liberada (DD-48,
  -- RN-34), aplicado aqui — antes de existir qualquer reserva em
  -- asaas_transfers, não só na hora de marcar "pago".
  SELECT p.gatilho INTO v_gatilho
    FROM public.pagamento_solicitado_parcelas p
   WHERE p.conta_pagar_id = v_conta.id AND p.liberacao_status <> 'liberada';
  IF FOUND THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'parcela_aguardando_gatilho',
      'mensagem', format('Parcela aguardando o gatilho "%s": ainda não pode ser paga.', v_gatilho));
  END IF;

  IF p_valor IS NULL OR p_valor <= 0
     OR p_valor > v_conta.valor - private.ja_saiu(v_conta.id, v_conta.valor_pago) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'valor_invalido',
      'mensagem', 'O valor precisa ser positivo e no máximo o saldo da conta.');
  END IF;

  SELECT * INTO v_chave
    FROM public.fornecedor_chaves_pix c
   WHERE c.fornecedor_id = v_conta.fornecedor_id
     AND c.status <> 'revogada';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_nao_cadastrada',
      'mensagem', 'O fornecedor não tem chave PIX cadastrada.');
  END IF;

  IF v_chave.status <> 'validada' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_aguardando_validacao',
      'mensagem', 'A chave PIX do fornecedor aguarda a validação por videochamada gravada.');
  END IF;

  IF v_chave.cadastrada_em > now() - interval '24 hours' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_em_espera',
      'mensagem', 'Chave PIX nova ou trocada: o pagamento só é liberado 24 h depois do cadastro.',
      'liberada_em', v_chave.cadastrada_em + interval '24 hours');
  END IF;

  SELECT regexp_replace(coalesce(f.cnpj, f.cnpj_cpf, ''), '[^0-9]', '', 'g')
    INTO v_cnpj
    FROM public.fornecedores f
   WHERE f.id = v_conta.fornecedor_id;

  IF v_chave.empresa_id IS DISTINCT FROM p_empresa_id
     OR coalesce(v_cnpj, '') = '' OR v_chave.titular_documento IS DISTINCT FROM v_cnpj THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'titular_diferente',
      'mensagem', 'O titular da chave PIX não é o CNPJ do fornecedor.');
  END IF;

  IF btrim(coalesce(p_chave_informada, '')) <> ''
     AND private.normalizar_chave_pix(p_chave_informada, v_chave.tipo_chave)
         IS DISTINCT FROM private.normalizar_chave_pix(v_chave.chave_pix, v_chave.tipo_chave) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_diferente_do_cadastro',
      'mensagem', 'A chave informada não é a chave cadastrada e validada do fornecedor.');
  END IF;

  IF private.pediu_e_quer_pagar(v_conta.id, p_user_id) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'quem_pediu_nao_paga',
      'mensagem', 'Quem pediu o pagamento não pode pagar. Outra pessoa do Financeiro envia este PIX.');
  END IF;

  IF NOT private.pagamento_fornecedor_aprovado(v_conta.id, GREATEST(v_conta.valor, p_valor)) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'sem_aprovacao_na_alcada',
      'mensagem', format(
        'Pagamento sem aprovação na alçada: até R$ %s aprova o analista financeiro; acima, a Diretora Financeira ou um sócio. Contam a ordem de compra e o que soma para o fornecedor.',
        private.alcada_limite_analista()));
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.asaas_transfers t
     WHERE t.fornecedor_id = v_conta.fornecedor_id
       AND t.valor = p_valor
       AND t.chave_pix = v_chave.chave_pix
       AND coalesce(t.status, '') NOT IN ('FAILED', 'CANCELLED')
       AND (t.created_at AT TIME ZONE 'America/Sao_Paulo')::date = v_hoje
  ) INTO v_duplicado;

  IF v_duplicado AND NOT coalesce(p_confirmar_duplicado, false) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'possivel_duplicidade',
      'mensagem', 'Já existe PIX hoje para este fornecedor, com a mesma chave e o mesmo valor. Confirme para pagar de novo.');
  END IF;

  INSERT INTO public.asaas_transfers
    (empresa_id, valor, chave_pix, tipo_chave, descricao, status, idempotency_key, user_id,
     conta_pagar_id, fornecedor_id, fornecedor_chave_pix_id, metadata)
  VALUES
    (p_empresa_id, p_valor, v_chave.chave_pix, v_chave.tipo_chave, p_descricao, 'PENDING',
     p_idempotency_key, p_user_id, v_conta.id, v_conta.fornecedor_id, v_chave.id,
     jsonb_build_object('duplicidade_confirmada', v_duplicado))
  ON CONFLICT (empresa_id, idempotency_key) DO NOTHING
  RETURNING * INTO v_reserva;

  IF v_reserva.id IS NULL THEN
    SELECT * INTO v_existente
      FROM public.asaas_transfers t
     WHERE t.empresa_id = p_empresa_id AND t.idempotency_key = p_idempotency_key;
    RETURN jsonb_build_object('liberado', true, 'nova', false, 'reserva', to_jsonb(v_existente));
  END IF;

  RETURN jsonb_build_object('liberado', true, 'nova', true, 'reserva', to_jsonb(v_reserva));
END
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

-- 6. Conta de teste não aprova pagamento de verdade ---------------------------------------------------------------
-- Fica cadastrada, com o papel desligado. `.invalid` é domínio reservado: nenhuma pessoa tem e-mail nele.
UPDATE public.papeis_alcada_pagamento p SET ativo = false
  FROM auth.users u WHERE u.id = p.user_id AND p.ativo AND u.email ILIKE '%.invalid';
