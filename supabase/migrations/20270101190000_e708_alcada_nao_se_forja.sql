-- E708: a alçada de pagamento não se forja.
--
-- Por que: duas portas deixavam uma pessoa sozinha montar a aprovação de um pagamento.
--   1. `aprovacao_assinaturas` aceita UPDATE e DELETE do cliente logado: quem pediu a
--      conta podia dar UPDATE na própria linha, no `user_id` e na `solicitacao_id`, e
--      aparecer como o aprovador que assinou — ou apagar a assinatura da Diretora.
--      A contagem de quórum, a espera dos dois substitutos e a regra "quem pediu não
--      paga" leem essa tabela. A linha forjada vale como assinatura.
--   2. `solicitacoes_aprovacao` aceita, pela tela, UPDATE do `solicitado_por`. Quem pediu
--      trocava o pedido para o nome de outra pessoa — ou apontava a solicitação para
--      outra conta — e deixava de ser "quem pediu", podendo aprovar e pagar a conta que
--      ele mesmo lançou.
--
-- O que muda:
--   * assinatura é registro assinado: nasce pela função de aprovar, que confere a alçada,
--     e depois não muda nem é apagada. As recusas saem com mensagem legível na tela.
--   * quem pediu, desde quando e qual é a conta do pedido não mudam pelo cliente logado.
--   * a assinatura só nasce com a chave da função de aprovar ligada (app.aprovacao_rpc = 'on'),
--     e o pedido só vira "aprovado" pelo nome posto por ela. A função de aprovar é
--     redefinida aqui para ligar a chave antes de gravar e não regravar assinatura que já existe.
--   * a trilha financeira e a trilha de logs passam a ser só de leitura para o cliente
--     logado: quem grava é o banco (`fn_auditoria_financeira` e `audit_trigger_function`,
--     ambos SECURITY DEFINER). Trilha que o interessado reescreve não é trilha.
--
-- Segue valendo "quebrar o vidro" (DD-96): acesso direto ao banco pelo dono continua
-- possível, e por isso é que a trilha existe — o que sai do caminho normal fica gravado.
-- Volta em supabase/volta/20270101190000_e708_alcada_nao_se_forja.volta.sql.

-- ---------------------------------------------------------------------------
-- 1. Assinatura nasce pela aprovação e não muda mais
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.assinatura_so_pela_aprovacao()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_setting('app.aprovacao_rpc', true) IS NOT DISTINCT FROM 'on' THEN
      RETURN NEW;
    END IF;
    -- A assinatura que já existia é a registrada pela aprovação; a mesma pessoa não assina duas vezes.
    IF EXISTS (SELECT 1 FROM public.aprovacao_assinaturas a
                WHERE a.solicitacao_id = NEW.solicitacao_id AND a.user_id = NEW.user_id) THEN
      RETURN NULL;
    END IF;
    RAISE EXCEPTION 'A assinatura sai da tela de aprovações' USING ERRCODE = '42501',
      HINT = 'Aprove o pagamento pela tela de aprovações: ela confere a alçada e registra quem assinou.';
  END IF;

  RAISE EXCEPTION 'Assinatura não muda e não se apaga' USING ERRCODE = '42501',
    HINT = 'Se a assinatura estiver errada, cancele o pedido de aprovação e peça de novo.';
END
$function$;

REVOKE ALL ON FUNCTION private.assinatura_so_pela_aprovacao() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_assinatura_so_pela_aprovacao ON public.aprovacao_assinaturas;
CREATE TRIGGER trg_assinatura_so_pela_aprovacao
  BEFORE INSERT OR UPDATE OR DELETE ON public.aprovacao_assinaturas
  FOR EACH ROW EXECUTE FUNCTION private.assinatura_so_pela_aprovacao();

-- Sem UPDATE e sem DELETE pela API: o caminho aceito é a função de aprovar.
REVOKE UPDATE, DELETE, TRUNCATE ON public.aprovacao_assinaturas FROM authenticated, anon, service_role;
GRANT SELECT, INSERT ON public.aprovacao_assinaturas TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Quem pediu e desde quando não mudam
-- ---------------------------------------------------------------------------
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
     OR NEW.solicitado_em IS DISTINCT FROM OLD.solicitado_em
     OR NEW.conta_pagar_id IS DISTINCT FROM OLD.conta_pagar_id THEN
    RAISE EXCEPTION 'Quem pediu, quando pediu e a conta do pedido não mudam' USING ERRCODE = '42501',
      HINT = 'O pedido guarda quem pediu e desde quando. Trocar a conta do pedido é recusado.';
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
  -- Ninguém troca quem aprovou pela mão: quem aprovou é quem assinou.
  IF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
     AND current_setting('app.aprovacao_rpc', true) IS DISTINCT FROM 'on'
     AND v_uid IS NOT NULL THEN
    RAISE EXCEPTION 'O pagamento é aprovado pela tela de aprovações' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$;

-- ---------------------------------------------------------------------------
-- 2b. O cancelamento da liberação dupla é a única rejeição que guarda quem a decidiu
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancelar_liberacao_dupla(p_conta_pagar_id uuid, p_motivo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_solicitacao uuid;
  v_linhas integer;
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
  PERFORM set_config('app.aprovacao_rpc', 'on', true);
  UPDATE public.solicitacoes_aprovacao s
     SET status = 'rejeitado', aprovado_por = v_uid, aprovado_em = now(), motivo_rejeicao = 'Liberação cancelada: ' || btrim(p_motivo)
   WHERE s.id = v_solicitacao AND s.status = 'aprovado'
     AND EXISTS (SELECT 1 FROM public.aprovacao_assinaturas a WHERE a.solicitacao_id = s.id AND a.como = 'substituto');
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  PERFORM set_config('app.aprovacao_rpc', 'off', true);
  IF v_linhas = 0 THEN
    RAISE EXCEPTION 'Este pagamento não foi liberado por dois substitutos' USING ERRCODE = '22023';
  END IF;
END
$function$;

-- ---------------------------------------------------------------------------
-- 3. Trilha financeira: só o banco escreve
-- ---------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.auditoria_financeira FROM anon, authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.auditoria_financeira FROM service_role;
GRANT SELECT ON public.auditoria_financeira TO authenticated, service_role;
GRANT INSERT ON public.auditoria_financeira TO service_role;

-- ---------------------------------------------------------------------------
-- 4. A tela de aprovações: a chave liga antes de o pedido virar "aprovado"
-- ---------------------------------------------------------------------------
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

  -- A chave fica ligada só enquanto a função grava a assinatura e o nome do aprovador; depois volta a fechar.
  PERFORM set_config('app.aprovacao_rpc', 'on', true);
  IF NOT EXISTS (SELECT 1 FROM public.aprovacao_assinaturas a WHERE a.solicitacao_id = p_solicitacao_id AND a.user_id = v_uid) THEN
    INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id)
    VALUES (p_solicitacao_id, v_uid)
    ON CONFLICT (solicitacao_id, user_id) DO NOTHING;
  END IF;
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

  -- O pedido só vira "aprovado" pela função de aprovar, que confere a alçada e conta as assinaturas.
  PERFORM set_config('app.aprovacao_rpc', 'on', true);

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
