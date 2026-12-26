-- E016 — alçada de pagamento: Diretora Financeira, soma do dia e valor assinado.
--
-- Decisões do dono:
--   14/12/2026  acima de R$ 5.000 quem aprova é a Diretora Financeira, sem teto.
--               O cargo "coordenador financeiro" não existe: sai da lista.
--   06/12/2026  (DD-43) a faixa vale sobre o total da ordem de compra e sobre a
--               soma do dia para o mesmo fornecedor.
--   quem pediu não aprova; quem lançou também não.
--
-- Regras que passam a valer no banco, para a tela e para a API:
--   1. papel `coordenador_financeiro` vira `diretora_financeira`;
--   2. o valor que decide a alçada é o maior entre a conta, o total da ordem de
--      compra e a soma do dia do fornecedor, contada no dia do pagamento;
--   3. a assinatura guarda o valor e o fornecedor vistos; se um deles mudar, a
--      aprovação cai e a tela pede outra;
--   4. paga-se no máximo o saldo da conta e o valor aprovado;
--   5. quem lançou, quem pediu e o fornecedor de conta paga ficam registrados: não
--      mudam depois; conta nenhuma nasce paga.
--
-- Nenhuma pessoa é cadastrada aqui: o papel é dado na tela Alçada de Pagamento.
-- Nada é apagado.

-- 1. Papel ------------------------------------------------------------------
ALTER TABLE public.papeis_alcada_pagamento
  DROP CONSTRAINT IF EXISTS papeis_alcada_pagamento_papel_check;
UPDATE public.papeis_alcada_pagamento
   SET papel = 'diretora_financeira'
 WHERE papel = 'coordenador_financeiro';
ALTER TABLE public.papeis_alcada_pagamento
  ADD CONSTRAINT papeis_alcada_pagamento_papel_check
  CHECK (papel IN ('analista_financeiro', 'diretora_financeira'));

COMMENT ON TABLE public.papeis_alcada_pagamento IS
  'Quem aprova pagamento a fornecedor, por papel: analista_financeiro (até '
  'private.alcada_limite_analista()) e diretora_financeira (qualquer valor).';

CREATE OR REPLACE FUNCTION private.aprovador_na_alcada(p_user_id uuid, p_valor numeric)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT p_user_id IS NOT NULL
     AND p_valor IS NOT NULL
     AND EXISTS (
       SELECT 1
         FROM public.papeis_alcada_pagamento p
        WHERE p.user_id = p_user_id
          AND p.ativo
          AND (
                p.papel = 'diretora_financeira'
             OR (p.papel = 'analista_financeiro' AND p_valor <= private.alcada_limite_analista())
          )
     )
$function$;

-- 2. Valor que decide a alçada ------------------------------------------------
-- Sessão que veio da API: usuário logado ou chave de serviço. Manutenção direta no
-- banco (migration, rotina agendada) não tem papel de API e não passa pela alçada.
CREATE OR REPLACE FUNCTION private.sessao_da_api()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  SELECT auth.uid() IS NOT NULL
      OR COALESCE(
           NULLIF(current_setting('request.jwt.claim.role', true), ''),
           NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
           '') <> ''
$function$;
REVOKE ALL ON FUNCTION private.sessao_da_api() FROM PUBLIC, anon, authenticated;

-- Um pagamento por vez para o mesmo CNPJ: o segundo já enxerga o primeiro na soma.
CREATE OR REPLACE FUNCTION private.trava_fornecedor(p_fornecedor_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT pg_advisory_xact_lock(hashtextextended('alcada_fornecedor:' || COALESCE(
           (SELECT NULLIF(regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '\D', '', 'g'), '')
              FROM public.fornecedores f WHERE f.id = p_fornecedor_id),
           p_fornecedor_id::text), 0))
$function$;
REVOKE ALL ON FUNCTION private.trava_fornecedor(uuid) FROM PUBLIC, anon, authenticated;

-- Soma do dia do fornecedor (pelo CNPJ, em qualquer empresa do grupo):
--   * contas em aberto que vencem no mesmo dia desta;
--   * contas de que saiu dinheiro no dia do pagamento (p_dia; vazio = hoje): baixa,
--     lançamento no caixa ou PIX. Dinheiro que saiu conta mesmo com a conta ou o
--     lançamento na lixeira, ou com a conta cancelada. Só a conciliação desfeita
--     não conta: ali o dinheiro era de outro título.
CREATE OR REPLACE FUNCTION private.valor_para_alcada(
  p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH conta AS (
    SELECT c.id, c.fornecedor_id, c.data_vencimento,
           regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '\D', '', 'g') AS documento,
           COALESCE(p_dia, (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS dia
      FROM public.contas_pagar c
      LEFT JOIN public.fornecedores f ON f.id = c.fornecedor_id
     WHERE c.id = p_conta_pagar_id
  ),
  mesmo_fornecedor AS (
    SELECT f.id
      FROM conta k
      JOIN public.fornecedores f
        ON f.id = k.fornecedor_id
        OR (k.documento <> ''
            AND regexp_replace(COALESCE(f.cnpj, f.cnpj_cpf, ''), '\D', '', 'g') = k.documento)
  ),
  outras AS (
    SELECT GREATEST(o.valor, COALESCE(o.valor_pago, 0), COALESCE(m.total, 0), COALESCE(t.total, 0)) AS valor,
           (o.deleted_at IS NULL AND o.status <> 'cancelado') AS em_uso,
           (o.data_vencimento = k.data_vencimento) AS vence_no_dia,
           (COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial')
            OR COALESCE(m.total, 0) > 0 OR COALESCE(t.total, 0) > 0) AS saiu_dinheiro,
           (COALESCE(m.no_dia, false) OR COALESCE(t.no_dia, false)
            OR ((COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial'))
                AND COALESCE(o.data_pagamento, (o.updated_at AT TIME ZONE 'America/Sao_Paulo')::date) = k.dia)
           ) AS saiu_no_dia
      FROM conta k
      JOIN public.contas_pagar o
        ON o.id <> k.id AND o.fornecedor_id IN (SELECT id FROM mesmo_fornecedor)
      LEFT JOIN LATERAL (
        SELECT GREATEST(sum(x.valor) FILTER (WHERE x.deleted_at IS NULL), max(x.valor)) AS total,
               bool_or(x.data_movimentacao::date = k.dia) AS no_dia
          FROM public.movimentacoes x
         WHERE x.conta_pagar_id = o.id AND x.tipo = 'saida'
           AND (x.deleted_at IS NULL OR x.origem IS DISTINCT FROM 'conciliacao')) m ON true
      LEFT JOIN LATERAL (
        SELECT sum(x.valor) AS total,
               bool_or((x.created_at AT TIME ZONE 'America/Sao_Paulo')::date = k.dia) AS no_dia
          FROM public.asaas_transfers x
         WHERE x.conta_pagar_id = o.id AND COALESCE(x.status, '') NOT IN ('FAILED', 'CANCELLED')) t ON true
  ),
  ordem AS (
    SELECT COALESCE(sum(p.valor_solicitado), 0) AS total
      FROM public.pagamento_solicitado_parcelas p
     WHERE p.supply_pedido_compra_id = (
             SELECT x.supply_pedido_compra_id
               FROM public.pagamento_solicitado_parcelas x
              WHERE x.conta_pagar_id = p_conta_pagar_id
              LIMIT 1)
  )
  SELECT GREATEST(
    p_valor + (SELECT COALESCE(sum(valor), 0) FROM outras
                WHERE saiu_no_dia OR (vence_no_dia AND (em_uso OR saiu_dinheiro))),
    (SELECT total FROM ordem))
$function$;
-- A função de aprovar roda com as permissões de quem aprova. `private` não é exposto na API.
REVOKE ALL ON FUNCTION private.valor_para_alcada(uuid, numeric, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.valor_para_alcada(uuid, numeric, date) TO authenticated, service_role;
COMMENT ON FUNCTION private.valor_para_alcada(uuid, numeric, date) IS
  'Maior entre o valor da conta, o total da ordem de compra e a soma do dia para o fornecedor (DD-43).';

-- 3. Assinatura presa ao que foi visto -----------------------------------------
ALTER TABLE public.aprovacao_assinaturas
  ADD COLUMN IF NOT EXISTS valor_assinado numeric(15,2),
  ADD COLUMN IF NOT EXISTS fornecedor_assinado uuid;
COMMENT ON COLUMN public.aprovacao_assinaturas.valor_assinado IS
  'Valor da conta no momento da assinatura, gravado pelo banco. Conta que passa deste valor exige nova aprovação.';
COMMENT ON COLUMN public.aprovacao_assinaturas.fornecedor_assinado IS
  'Fornecedor da conta no momento da assinatura. Troca de fornecedor exige nova aprovação.';

CREATE OR REPLACE FUNCTION private.assinatura_grava_valor_visto()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  -- Sempre do banco: o que vier de quem insere é ignorado.
  NEW.valor_assinado := NULL;
  NEW.fornecedor_assinado := NULL;
  SELECT c.valor, c.fornecedor_id INTO NEW.valor_assinado, NEW.fornecedor_assinado
    FROM public.solicitacoes_aprovacao s
    JOIN public.contas_pagar c ON c.id = s.conta_pagar_id
   WHERE s.id = NEW.solicitacao_id;
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.assinatura_grava_valor_visto() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_assinatura_grava_valor_visto ON public.aprovacao_assinaturas;
CREATE TRIGGER trg_assinatura_grava_valor_visto
  BEFORE INSERT ON public.aprovacao_assinaturas
  FOR EACH ROW EXECUTE FUNCTION private.assinatura_grava_valor_visto();

-- A aprovação cobre este pagamento? p_dia: dia em que o dinheiro sai (vazio = hoje).
CREATE OR REPLACE FUNCTION private.pagamento_na_alcada(
  p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM (
        SELECT s.id, s.status, s.user_id, s.solicitado_por
          FROM public.solicitacoes_aprovacao s
         WHERE s.conta_pagar_id = p_conta_pagar_id
         ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC
         LIMIT 1
      ) ult
      JOIN public.aprovacao_assinaturas a ON a.solicitacao_id = ult.id
      JOIN public.contas_pagar c ON c.id = p_conta_pagar_id
     WHERE ult.status = 'aprovado'
       AND a.user_id IS DISTINCT FROM ult.user_id
       AND a.user_id IS DISTINCT FROM ult.solicitado_por
       AND a.user_id IS DISTINCT FROM c.user_id
       AND p_valor <= COALESCE(a.valor_assinado, 0) + 0.01   -- tolerância da conciliação
       AND a.fornecedor_assinado IS NOT DISTINCT FROM c.fornecedor_id
       AND private.aprovador_na_alcada(
             a.user_id, private.valor_para_alcada(p_conta_pagar_id, p_valor, p_dia))
  )
$function$;
REVOKE ALL ON FUNCTION private.pagamento_na_alcada(uuid, numeric, date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.pagamento_fornecedor_aprovado(p_conta_pagar_id uuid, p_valor numeric)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT private.pagamento_na_alcada(p_conta_pagar_id, p_valor, NULL)
$function$;

-- Para a tela: a aprovação que existe ainda cobre o pagamento? Outra conta do mesmo
-- fornecedor pode ter chegado depois e levado a soma para a faixa de cima.
-- `liberada` é nulo em conta sem fornecedor: nela vale só a faixa da empresa.
CREATE OR REPLACE FUNCTION public.situacao_aprovacao_conta(p_conta_pagar_id uuid, p_dia date DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_conta public.contas_pagar%ROWTYPE;
BEGIN
  SELECT * INTO v_conta FROM public.contas_pagar WHERE id = p_conta_pagar_id;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_conta.empresa_id) THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'liberada', CASE WHEN v_conta.fornecedor_id IS NOT NULL
                     THEN private.pagamento_na_alcada(v_conta.id, v_conta.valor, p_dia) END,
    'valor_na_alcada', private.valor_para_alcada(v_conta.id, v_conta.valor, p_dia),
    'limite_analista', private.alcada_limite_analista());
END
$function$;
REVOKE ALL ON FUNCTION public.situacao_aprovacao_conta(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.situacao_aprovacao_conta(uuid, date) TO authenticated, service_role;

-- Valor maior ou fornecedor trocado: a solicitação em aberto ou aprovada cai com o
-- motivo escrito, e a tela volta a oferecer "Solicitar Aprovação". As assinaturas
-- continuam guardadas.
CREATE OR REPLACE FUNCTION private.contas_pagar_reabre_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.solicitacoes_aprovacao s
     SET status = 'rejeitado',
         aprovado_por = NULL,   -- ninguém recusou; quem assinou segue em aprovacao_assinaturas
         motivo_rejeicao = CASE
           WHEN NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id
             THEN 'O fornecedor da conta mudou depois do pedido de aprovação: peça nova aprovação.'
           ELSE format('O valor passou de R$ %s para R$ %s depois do pedido de aprovação: peça nova aprovação.',
                       OLD.valor, NEW.valor)
         END
   WHERE s.conta_pagar_id = NEW.id
     AND s.status IN ('pendente', 'aprovado');
  RETURN NULL;
END
$function$;
REVOKE ALL ON FUNCTION private.contas_pagar_reabre_alcada() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_contas_pagar_reabre_alcada ON public.contas_pagar;
CREATE TRIGGER trg_contas_pagar_reabre_alcada
  AFTER UPDATE ON public.contas_pagar
  FOR EACH ROW
  WHEN (OLD.status IN ('pendente', 'vencido', 'parcial')
        AND (NEW.valor > OLD.valor OR NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id))
  EXECUTE FUNCTION private.contas_pagar_reabre_alcada();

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
  v_valor numeric;
  v_lancador_id uuid;
  v_valor_alcada numeric;
  v_fornecedor text;
  v_linhas integer;
  v_assinaturas integer;
  v_quorum integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  -- FOR UPDATE serializa aprovações concorrentes da mesma solicitação.
  SELECT s.conta_pagar_id, cp.empresa_id, s.user_id, cp.fornecedor_id, cp.valor, cp.user_id
    INTO v_conta_pagar_id, v_empresa_id, v_solicitante_id, v_fornecedor_id, v_valor, v_lancador_id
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

  -- Segregação de função: quem solicitou ou lançou a conta nunca a aprova.
  IF v_uid = v_solicitante_id OR v_uid = v_lancador_id THEN
    RAISE EXCEPTION 'autoaprovacao_nao_permitida' USING ERRCODE = '42501';
  END IF;

  -- Alçada por papel (A9 / DD-43): até o limite aprova o analista financeiro;
  -- acima, só a Diretora Financeira, sem teto. O valor que conta é o maior entre
  -- a conta, o total da ordem de compra e a soma do dia para o fornecedor.
  v_valor_alcada := private.valor_para_alcada(v_conta_pagar_id, v_valor);
  IF v_fornecedor_id IS NOT NULL AND NOT private.aprovador_na_alcada(v_uid, v_valor_alcada) THEN
    RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
      DETAIL = format(
        'Pagamento a fornecedor de R$ %s (R$ %s na alçada, com a ordem de compra e a soma do dia): até R$ %s aprova o analista financeiro; acima, só a Diretora Financeira.',
        v_valor, v_valor_alcada, private.alcada_limite_analista()
      );
  END IF;

  v_quorum := private.quorum_aprovacao(v_empresa_id, v_valor);

  INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id)
  VALUES (p_solicitacao_id, v_uid)
  ON CONFLICT (solicitacao_id, user_id) DO NOTHING;

  SELECT COUNT(DISTINCT user_id)::int
    INTO v_assinaturas
  FROM public.aprovacao_assinaturas
  WHERE solicitacao_id = p_solicitacao_id;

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
  PERFORM set_config('app.aprovacao_rpc', 'off', true);
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;

  UPDATE public.solicitacoes_aprovacao
     SET status = 'aprovado',
         aprovado_por = v_uid,
         aprovado_em = now()
   WHERE id = p_solicitacao_id;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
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

-- 4. Pagamento --------------------------------------------------------------------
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
  v_valor numeric;          -- o valor da conta depois desta gravação
  v_montante numeric;       -- o valor que precisa estar aprovado
  v_pix numeric;
  v_limite numeric;
  v_quorum integer;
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

  IF NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id THEN
    RAISE EXCEPTION 'O fornecedor muda antes do pagamento, com nova aprovação'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.fornecedor_id IS NOT NULL THEN
    PERFORM private.trava_fornecedor(NEW.fornecedor_id);
  END IF;

  -- valor e valor_original andam juntos (fn_sync_valor_cp, que roda depois daqui).
  v_valor := GREATEST(NEW.valor, CASE WHEN NEW.valor_original IS DISTINCT FROM OLD.valor_original
                                      THEN NEW.valor_original END);

  SELECT COALESCE(sum(m.valor), 0),
         (array_agg(m.data_movimentacao::date ORDER BY m.created_at DESC, m.id DESC))[1],
         COALESCE(bool_or(m.origem = 'conciliacao'), false)
    INTO v_caixa, v_dia_caixa, v_conciliada
    FROM public.movimentacoes m
   WHERE m.conta_pagar_id = NEW.id AND m.tipo = 'saida' AND m.deleted_at IS NULL;

  -- Com lançamento no caixa, a compensação da conciliação não é dinheiro que saiu.
  v_saida := GREATEST(v_caixa, COALESCE(NEW.valor_pago, 0)
    - CASE WHEN v_caixa > 0 THEN abs(COALESCE(NEW.valor_ajuste_conciliacao, 0)) ELSE 0 END);

  -- Juros e multa entram pela conciliação com o extrato; fora dela, só até o saldo.
  IF NOT v_conciliada AND v_saida > v_valor + 0.01 THEN
    RAISE EXCEPTION 'Pagamento maior que o saldo da conta'
      USING ERRCODE = '42501',
            DETAIL = format('conta_pagar %s: valor %s, pagamento %s', NEW.id, v_valor, v_saida);
  END IF;

  v_dia := COALESCE(v_dia_caixa,
                    CASE WHEN NEW.data_pagamento IS DISTINCT FROM OLD.data_pagamento THEN NEW.data_pagamento END,
                    v_hoje);
  IF v_dia > v_hoje THEN
    RAISE EXCEPTION 'A data do pagamento não pode ser futura' USING ERRCODE = '42501';
  END IF;
  NEW.data_pagamento := COALESCE(NEW.data_pagamento, v_dia);
  v_montante := GREATEST(OLD.valor, v_valor, v_saida);

  -- PIX reservado já passou pela alçada em reservar_pix_fornecedor. A baixa que o
  -- servidor registra depois vale até o valor enviado.
  IF v_uid IS NULL THEN
    SELECT COALESCE(sum(t.valor), 0) INTO v_pix
      FROM public.asaas_transfers t
     WHERE t.conta_pagar_id = NEW.id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED');
    IF v_pix > 0
       AND v_pix + 0.01 >= (CASE WHEN NEW.status = 'pago' THEN GREATEST(v_valor, v_saida) ELSE v_saida END) THEN
      RETURN NEW;
    END IF;
  END IF;

  IF NEW.fornecedor_id IS NOT NULL
     AND NOT private.pagamento_na_alcada(NEW.id, v_montante, v_dia) THEN
    RAISE EXCEPTION 'Pagamento a fornecedor exige aprovação na alçada'
      USING ERRCODE = '42501',
            DETAIL = format(
              'conta_pagar %s: valor %s; até R$ %s aprova o analista financeiro, acima só a Diretora Financeira (contam a ordem de compra e a soma do dia)',
              NEW.id, v_montante, private.alcada_limite_analista()),
            HINT = 'Peça nova aprovação: o valor, o fornecedor ou a soma do dia mudou. Com juros ou multa, corrija antes o valor da conta.';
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

-- 5. O que fica registrado ----------------------------------------------------------
CREATE OR REPLACE FUNCTION private.contas_pagar_registro_da_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_com_pagamento boolean;
BEGIN
  IF NOT private.sessao_da_api() THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Quem lançou é quem está logado.
    IF v_uid IS NOT NULL THEN
      NEW.user_id := v_uid;
    END IF;
    NEW.aprovado_por := NULL;
    -- A parcela do Supply quitada só com crédito do fornecedor (valor 0, lançada pelo
    -- servidor) é a única que nasce paga: não há dinheiro a sair.
    IF (NEW.status IN ('pago', 'parcial') OR COALESCE(NEW.valor_pago, 0) > 0)
       AND (v_uid IS NOT NULL OR NEW.valor > 0 OR COALESCE(NEW.valor_pago, 0) > 0) THEN
      RAISE EXCEPTION 'Conta a pagar nasce em aberto'
        USING ERRCODE = '42501',
              HINT = 'Cadastre a conta, peça a aprovação quando for o caso e registre o pagamento.';
    END IF;
    RETURN NEW;
  END IF;

  v_com_pagamento := OLD.status IN ('pago', 'parcial') OR COALESCE(OLD.valor_pago, 0) > 0
    OR EXISTS (SELECT 1 FROM public.asaas_transfers t
                WHERE t.conta_pagar_id = OLD.id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED'))
    OR EXISTS (SELECT 1 FROM public.movimentacoes m
                WHERE m.conta_pagar_id = OLD.id AND m.tipo = 'saida' AND m.deleted_at IS NULL);

  IF TG_OP = 'DELETE' THEN
    IF v_com_pagamento THEN
      RAISE EXCEPTION 'Conta com pagamento não é excluída' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Quem lançou a conta não muda' USING ERRCODE = '42501';
  END IF;
  IF NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id THEN
    IF NEW.fornecedor_id IS NULL THEN
      RAISE EXCEPTION 'Conta de fornecedor não fica sem fornecedor'
        USING ERRCODE = '42501', HINT = 'Troque pelo fornecedor certo ou cancele a conta.';
    END IF;
    IF v_com_pagamento THEN
      RAISE EXCEPTION 'O fornecedor de conta com pagamento não muda' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF OLD.status = 'pago'
     AND (NEW.valor > OLD.valor OR (NEW.valor_original IS DISTINCT FROM OLD.valor_original
                                    AND NEW.valor_original > OLD.valor)) THEN
    RAISE EXCEPTION 'Conta paga não aumenta de valor'
      USING ERRCODE = '42501', HINT = 'Lance a diferença em outra conta.';
  END IF;
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.contas_pagar_registro_da_alcada() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_contas_pagar_registro_da_alcada ON public.contas_pagar;
CREATE TRIGGER trg_contas_pagar_registro_da_alcada
  BEFORE INSERT OR UPDATE OR DELETE ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION private.contas_pagar_registro_da_alcada();

-- Campos que só as funções de pagamento e conciliação gravam. SECURITY INVOKER de
-- propósito: dentro delas `current_user` é o dono do banco; na gravação direta pela
-- API é o papel da API.
CREATE OR REPLACE FUNCTION private.contas_pagar_campos_do_banco()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF current_user IN ('anon', 'authenticated', 'service_role')
     AND (NEW.valor_ajuste_conciliacao IS DISTINCT FROM OLD.valor_ajuste_conciliacao
          OR COALESCE(NEW.valor_pago, 0) < COALESCE(OLD.valor_pago, 0)
          OR (OLD.status IN ('pago', 'parcial') AND NEW.status IN ('pendente', 'vencido'))
          OR (OLD.status = 'pago' AND NEW.status = 'parcial')
          OR (NEW.data_pagamento IS DISTINCT FROM OLD.data_pagamento
              AND OLD.data_pagamento IS NOT NULL
              AND (OLD.status IN ('pago', 'parcial') OR COALESCE(OLD.valor_pago, 0) > 0))) THEN
    RAISE EXCEPTION 'Pagamento feito não se edita na conta'
      USING ERRCODE = '42501',
            HINT = 'Estorne o lançamento no caixa ou desfaça a conciliação.';
  END IF;
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.contas_pagar_campos_do_banco() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_contas_pagar_campos_do_banco ON public.contas_pagar;
CREATE TRIGGER trg_contas_pagar_campos_do_banco
  BEFORE UPDATE ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION private.contas_pagar_campos_do_banco();

-- O lançamento que pagou uma conta é a prova do pagamento: pela API ele pode ir para a
-- lixeira (estorno), mas não muda de valor, de data nem de conta. Também INVOKER: o RPC
-- de pagamento e a conciliação seguem gravando.
CREATE OR REPLACE FUNCTION private.movimentacao_de_pagamento()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP <> 'INSERT' AND OLD.conta_pagar_id IS NOT NULL AND OLD.tipo = 'saida' THEN
    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Lançamento de pagamento não se altera'
        USING ERRCODE = '42501', HINT = 'Estorne o lançamento e registre o pagamento de novo.';
    END IF;
    IF NEW.valor IS DISTINCT FROM OLD.valor
       OR NEW.data_movimentacao IS DISTINCT FROM OLD.data_movimentacao
       OR NEW.conta_pagar_id IS DISTINCT FROM OLD.conta_pagar_id
       OR NEW.tipo IS DISTINCT FROM OLD.tipo
       OR NEW.origem IS DISTINCT FROM OLD.origem
       OR (OLD.origem = 'conciliacao' AND NEW.deleted_at IS DISTINCT FROM OLD.deleted_at) THEN
      RAISE EXCEPTION 'Lançamento de pagamento não se altera'
        USING ERRCODE = '42501', HINT = 'Estorne o lançamento e registre o pagamento de novo.';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  -- Saída ligada a uma conta pela API é pagamento manual: pede comprovante.
  IF NEW.conta_pagar_id IS NOT NULL AND NEW.tipo = 'saida' THEN
    NEW.origem := 'manual';
  END IF;
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.movimentacao_de_pagamento() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_movimentacao_de_pagamento ON public.movimentacoes;
CREATE TRIGGER trg_movimentacao_de_pagamento
  BEFORE INSERT OR UPDATE OR DELETE ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION private.movimentacao_de_pagamento();

-- O PIX a fornecedor é gravado só pelo servidor (asaas-proxy e asaas-webhook).
CREATE OR REPLACE FUNCTION private.transferencia_so_pelo_servidor()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
  v_de_conta boolean := false;
BEGIN
  IF TG_OP <> 'INSERT' THEN v_de_conta := OLD.conta_pagar_id IS NOT NULL; END IF;
  IF TG_OP <> 'DELETE' THEN v_de_conta := v_de_conta OR NEW.conta_pagar_id IS NOT NULL; END IF;
  IF v_de_conta AND current_user IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Transferência de pagamento só é gravada pelo servidor' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.transferencia_so_pelo_servidor() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_transferencia_so_pelo_servidor ON public.asaas_transfers;
CREATE TRIGGER trg_transferencia_so_pelo_servidor
  BEFORE INSERT OR UPDATE OR DELETE ON public.asaas_transfers
  FOR EACH ROW EXECUTE FUNCTION private.transferencia_so_pelo_servidor();

CREATE OR REPLACE FUNCTION private.solicitacao_registro_da_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF NOT private.sessao_da_api() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- O pedido nasce em aberto, agora e em nome de quem está logado.
    IF v_uid IS NOT NULL THEN
      NEW.user_id := v_uid;
      NEW.solicitado_por := v_uid;
    END IF;
    NEW.status := 'pendente';
    NEW.aprovado_por := NULL;
    NEW.aprovado_em := NULL;
    NEW.solicitado_em := clock_timestamp();
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.solicitado_por IS DISTINCT FROM OLD.solicitado_por
     OR NEW.conta_pagar_id IS DISTINCT FROM OLD.conta_pagar_id
     OR NEW.solicitado_em IS DISTINCT FROM OLD.solicitado_em THEN
    RAISE EXCEPTION 'Quem pediu, quando pediu e a conta do pedido não mudam' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$;
REVOKE ALL ON FUNCTION private.solicitacao_registro_da_alcada() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_solicitacao_registro_da_alcada ON public.solicitacoes_aprovacao;
CREATE TRIGGER trg_solicitacao_registro_da_alcada
  BEFORE INSERT OR UPDATE ON public.solicitacoes_aprovacao
  FOR EACH ROW EXECUTE FUNCTION private.solicitacao_registro_da_alcada();

-- 6. PIX e devolução: mensagens com o cargo certo e o saldo da conta ---------------------------------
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
   WHERE cp.id = p_conta_pagar_id;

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
     OR p_valor > v_conta.valor - GREATEST(coalesce(v_conta.valor_pago, 0), (
          SELECT coalesce(sum(t.valor), 0) FROM public.asaas_transfers t
           WHERE t.conta_pagar_id = v_conta.id AND coalesce(t.status, '') NOT IN ('FAILED', 'CANCELLED'))) THEN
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

  IF NOT private.pagamento_fornecedor_aprovado(v_conta.id, GREATEST(v_conta.valor, p_valor)) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'sem_aprovacao_na_alcada',
      'mensagem', format(
        'Pagamento sem aprovação na alçada: até R$ %s aprova o analista financeiro; acima, só a Diretora Financeira. Contam a ordem de compra e a soma do dia do fornecedor.',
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

CREATE OR REPLACE FUNCTION private.assinatura_devolucao_na_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_valor numeric;
BEGIN
  SELECT d.valor INTO v_valor
    FROM public.solicitacoes_aprovacao s
    JOIN public.devolucoes_sinal d ON d.conta_pagar_id = s.conta_pagar_id
   WHERE s.id = NEW.solicitacao_id;
  IF FOUND AND NOT private.aprovador_na_alcada(NEW.user_id, v_valor) THEN
    RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
      DETAIL = 'Devolução de sinal segue a alçada de pagamento: analista até o limite, acima só a Diretora Financeira.';
  END IF;
  RETURN NEW;
END
$function$;
