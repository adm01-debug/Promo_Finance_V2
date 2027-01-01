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
     OR NEW.solicitado_em IS DISTINCT FROM OLD.solicitado_em THEN
    RAISE EXCEPTION 'Quem pediu, quando pediu e a conta do pedido não mudam' USING ERRCODE = '42501',
      HINT = 'O pedido guarda quem pediu e desde quando. Trocar a conta do pedido é recusado.';
  END IF;
  IF NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em AND NEW.aprovado_em IS NOT NULL THEN
    NEW.aprovado_em := now();
  END IF;
  IF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
     AND current_setting('app.aprovacao_rpc', true) IS DISTINCT FROM 'on'
     AND v_uid IS NOT NULL THEN
    RAISE EXCEPTION 'O pagamento é aprovado pela tela de aprovações' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$;

-- ---------------------------------------------------------------------------
-- 3. Trilha financeira: só o banco escreve
-- ---------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.auditoria_financeira FROM anon, authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.auditoria_financeira FROM service_role;
GRANT SELECT ON public.auditoria_financeira TO authenticated, service_role;
GRANT INSERT ON public.auditoria_financeira TO service_role;
