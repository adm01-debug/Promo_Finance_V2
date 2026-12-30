-- ============================================================
-- private.pediu_a_conta marcava a pessoa como pedinte em TODAS as contas.
--
-- A subconsulta de `solicitacoes_aprovacao` filtrava só `s.conta_pagar_id = p_conta_pagar_id`
-- no ramo de `user_id`; o ramo de `solicitado_por` ficava fora do escopo e `IN (s.user_id,
-- s.solicitado_por)` comparava com qualquer solicitação da empresa. Efeito: quem pedia
-- aprovação de UMA conta virava "quem pede não paga" em todas as outras — inclusive a
-- Diretora Financeira, que era então barrada em `livre_para_assinar` e em
-- `private.substitutos_da_conta`.
--
-- Agora a solicitação precisa ser da mesma conta. Sem mudança de assinatura, sem DDL.
-- Volta: supabase/volta/20261231230000_pedinte_vale_so_na_conta_dele.volta.sql
-- ============================================================
CREATE OR REPLACE FUNCTION private.pediu_a_conta(p_conta_pagar_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p_user_id IS NOT NULL
     AND (EXISTS (SELECT 1 FROM public.contas_pagar c
                   WHERE c.id = p_conta_pagar_id AND c.user_id = p_user_id)
       OR EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao s
                   WHERE s.conta_pagar_id = p_conta_pagar_id
                     AND (s.user_id = p_user_id OR s.solicitado_por = p_user_id)))
$function$;

REVOKE ALL ON FUNCTION private.pediu_a_conta(uuid, uuid) FROM PUBLIC, anon, authenticated;
