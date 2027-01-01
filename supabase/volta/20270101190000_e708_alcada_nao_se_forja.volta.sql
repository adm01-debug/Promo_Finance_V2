-- =====================================================================
-- DESFAZER — devolve o texto que o banco tinha antes de 20270101190000 (E708).
--
-- Devolve:
--   * `private.solicitacao_registro_da_alcada()`, o corpo de antes: sem a checagem de
--     troca do `solicitado_por` e sem a trava do `aprovado_por` fora da RPC. A trava de
--     status (pedido encerrado não reabre) continua, igual à de produção.
--   * `public.aprovar_solicitacao_pagamento(uuid)` e `public.cancelar_liberacao_dupla(uuid,text)`
--     ao texto de antes (sem a chave da RPC).
--   * os grants de escrita em `aprovacao_assinaturas` e em `auditoria_financeira` como
--     estavam: o cliente logado e a chave de serviço podiam escrever.
-- Apaga:
--   * o gatilho `trg_assinatura_so_pela_aprovacao` e a função dele.
-- Não apaga linha nenhuma de dado: o que a trilha gravou fica.
-- Rode com: psql -v ON_ERROR_STOP=1 -f <este arquivo>   (o arquivo já tem BEGIN/COMMIT)
-- =====================================================================
BEGIN;

DROP TRIGGER IF EXISTS trg_assinatura_so_pela_aprovacao ON public.aprovacao_assinaturas;
DROP FUNCTION IF EXISTS private.assinatura_so_pela_aprovacao();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.aprovacao_assinaturas TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.auditoria_financeira TO authenticated, service_role;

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
  -- "Aprovado" só sai da função de aprovar, que confere a alçada e conta as assinaturas; e pedido
  -- encerrado não volta a ficar em aberto. Recusar e cancelar o pedido continuam livres.
  IF NEW.conta_pagar_id IS NOT NULL AND NEW.status IS DISTINCT FROM OLD.status AND NEW.status NOT IN ('rejeitado', 'cancelado')
     AND current_setting('app.aprovacao_rpc', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'O pagamento é aprovado pela tela de aprovações' USING ERRCODE = '42501';
  END IF;
  IF NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em AND NEW.aprovado_em IS NOT NULL THEN
    NEW.aprovado_em := now();
  END IF;
  RETURN NEW;
END
$function$;


-- Devolve a função de aprovar ao texto de antes (20261229190100).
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

-- Devolve o cancelamento da liberação dupla ao texto de antes (20261229180000).
-- Um titular desfaz o que a dupla liberou, enquanto nada saiu. A conta volta a precisar de aprovação.
CREATE OR REPLACE FUNCTION public.cancelar_liberacao_dupla(p_conta_pagar_id uuid, p_motivo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_solicitacao uuid;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p
       WHERE p.user_id = v_uid AND p.ativo AND p.papel IN ('diretora_financeira', 'socio'))
     OR NOT EXISTS (SELECT 1 FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id AND public.empresa_acessivel(c.empresa_id)) THEN
    RAISE EXCEPTION 'Só a Diretora Financeira ou um sócio cancela a liberação' USING ERRCODE = '42501';
  END IF;
  IF length(btrim(COALESCE(p_motivo, ''))) < 5 THEN
    RAISE EXCEPTION 'Diga o motivo do cancelamento' USING ERRCODE = '22023';
  END IF;
  -- Quem está pagando segura a conta; quem cancela espera e vê o que aconteceu.
  PERFORM 1 FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.contas_pagar c
              WHERE c.id = p_conta_pagar_id AND (c.status IN ('pago', 'parcial') OR COALESCE(c.valor_pago, 0) > 0))
     OR EXISTS (SELECT 1 FROM public.asaas_transfers t
                 WHERE t.conta_pagar_id = p_conta_pagar_id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED')) THEN
    RAISE EXCEPTION 'O pagamento já saiu ou está saindo' USING ERRCODE = '22023';
  END IF;
  SELECT s.id INTO v_solicitacao FROM public.solicitacoes_aprovacao s WHERE s.conta_pagar_id = p_conta_pagar_id
   ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC LIMIT 1;
  UPDATE public.solicitacoes_aprovacao s
     SET status = 'rejeitado', aprovado_por = v_uid, aprovado_em = now(), motivo_rejeicao = 'Liberação cancelada: ' || btrim(p_motivo)
   WHERE s.id = v_solicitacao AND s.status = 'aprovado'
     AND EXISTS (SELECT 1 FROM public.aprovacao_assinaturas a WHERE a.solicitacao_id = s.id AND a.como = 'substituto');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pagamento não foi liberado por dois substitutos' USING ERRCODE = '22023';
  END IF;
END
$function$;

COMMIT;
