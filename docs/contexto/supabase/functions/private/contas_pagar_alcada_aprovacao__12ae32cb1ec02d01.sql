CREATE OR REPLACE FUNCTION private.contas_pagar_alcada_aprovacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_pagamento boolean;
  v_limite numeric;
  v_quorum integer;
  v_solicitacao_id uuid;
  v_solicitacao_status text;
  v_assinaturas integer;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  -- Autoaprovação: só a RPC de aprovação grava aprovado_por, e com o próprio
  -- aprovador. Limpar ou trocar o aprovador também é bloqueado.
  IF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
     AND NOT (
       current_setting('app.aprovacao_rpc', true) IS NOT DISTINCT FROM 'on'
       AND NEW.aprovado_por IS NOT DISTINCT FROM v_uid
     ) THEN
    RAISE EXCEPTION 'aprovado_por só pode ser gravado pela aprovação formal do pagamento'
      USING ERRCODE = '42501',
            HINT = 'Use a solicitação de aprovação (aprovar_solicitacao_pagamento).';
  END IF;

  v_pagamento :=
       (NEW.status = 'pago' AND OLD.status IS DISTINCT FROM 'pago')
    OR (NEW.status = 'parcial'
        AND OLD.status IS DISTINCT FROM 'parcial'
        AND OLD.status IS DISTINCT FROM 'pago')
    OR COALESCE(NEW.valor_pago, 0) > COALESCE(OLD.valor_pago, 0);

  IF NOT v_pagamento THEN
    RETURN NEW;
  END IF;

  IF NEW.fornecedor_id IS NOT NULL
     AND NOT private.pagamento_fornecedor_aprovado(NEW.id, GREATEST(OLD.valor, NEW.valor)) THEN
    RAISE EXCEPTION 'Pagamento a fornecedor exige aprovação na alçada'
      USING ERRCODE = '42501',
            DETAIL = format(
              'conta_pagar %s: valor %s; até R$ %s aprova o analista financeiro, acima só o coordenador financeiro',
              NEW.id, GREATEST(OLD.valor, NEW.valor), private.alcada_limite_analista()
            );
  END IF;

  -- Mesma faixa da RPC: a mais alta cujo piso <= valor (empresa antes da
  -- global). O limite abaixo e o piso da faixa aplicavel: conta sem faixa
  -- ativa nao exige solicitacao de aprovacao.
  SELECT COALESCE(cf.valor_minimo_aprovacao, 0),
         private.quorum_aprovacao(NEW.empresa_id, GREATEST(OLD.valor, NEW.valor))
    INTO v_limite, v_quorum
  FROM public.configuracoes_aprovacao cf
  WHERE cf.ativo IS TRUE
    AND (cf.empresa_id IS NULL OR cf.empresa_id = NEW.empresa_id)
  ORDER BY COALESCE(cf.empresa_id = NEW.empresa_id, false) DESC,
           (cf.valor_minimo_aprovacao IS NULL
            OR cf.valor_minimo_aprovacao <= GREATEST(OLD.valor, NEW.valor)) DESC,
           CASE WHEN cf.valor_minimo_aprovacao IS NULL
                     OR cf.valor_minimo_aprovacao <= GREATEST(OLD.valor, NEW.valor)
                THEN cf.valor_minimo_aprovacao END DESC NULLS LAST,
           cf.valor_minimo_aprovacao ASC NULLS LAST
  LIMIT 1;

  IF NOT FOUND OR GREATEST(OLD.valor, NEW.valor) < v_limite THEN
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
    SELECT count(DISTINCT a.user_id)::int
      INTO v_assinaturas
    FROM public.aprovacao_assinaturas a
    WHERE a.solicitacao_id = v_solicitacao_id;

    IF v_assinaturas >= v_quorum THEN
      RETURN NEW;
    END IF;
  END IF;

  RAISE EXCEPTION 'Pagamento acima da alçada exige aprovação'
    USING ERRCODE = '42501',
          DETAIL = format(
            'conta_pagar %s: valor %s >= alçada %s; solicitação mais recente: %s',
            NEW.id, GREATEST(OLD.valor, NEW.valor), v_limite,
            COALESCE(v_solicitacao_status, 'nenhuma')
          );
END
$function$
