-- 20261204160000_empresa_membro_ativo_apelido_empresa_acessivel.sql
-- Etapa 049 do plano de QA (ACH-RLS-06).
--
-- PROBLEMA: `empresa_acessivel(uuid)` e `empresa_membro_ativo(uuid)` eram duas
-- cópias da mesma regra de pertencimento. Medido em produção em 2026-12-04, o
-- corpo das duas é o mesmo predicado (`_empresa_id IS NOT NULL AND EXISTS (... user_empresas
-- ... ue.user_id = auth.uid() AND ue.ativo)`); a diferença textual é só `;` e
-- quebra de linha, e os md5 diferem por isso. Duas cópias significam que mudar a
-- regra de pertencimento (ex.: exigir empresa ativa) ficaria pela metade.
--
-- SOLUÇÃO: `empresa_membro_ativo` vira apelido de `empresa_acessivel`. O
-- `CREATE OR REPLACE` preserva as dependências: as 18 policies que citam
-- `empresa_membro_ativo` continuam válidas, sem reescrita. Assinatura, retorno,
-- STABLE, SECURITY DEFINER e `SET search_path` idênticos aos de antes.
--
-- NÃO use DROP: sem CASCADE falha por dependência; com CASCADE derruba as 18
-- policies e a tabela fica com a operação negando tudo em silêncio.
--
-- Reverter: recriar com o corpo anterior
--   SELECT _empresa_id IS NOT NULL
--      AND EXISTS (SELECT 1 FROM public.user_empresas ue
--                  WHERE ue.empresa_id = _empresa_id
--                    AND ue.user_id = (SELECT auth.uid())
--                    AND ue.ativo = true);

CREATE OR REPLACE FUNCTION public.empresa_membro_ativo(_empresa_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  -- apelido de compatibilidade: as policies antigas citam este nome
  SELECT public.empresa_acessivel(_empresa_id)
$function$
