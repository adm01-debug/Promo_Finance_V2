-- ============================================================
-- E016 (tela): os nomes de quem está na alçada chegam ao admin
--
-- Medido em produção (31/12, projeto bwwbeyolnnzppeuhgkcd):
--   papeis_alcada_pagamento tem 2 linhas ativas (analista e diretora)
--   public.pessoas_da_alcada() responde a elas, com nome
--   mas a policy profiles_select só deixa cada um ler o PRÓPRIO perfil
--   ("Users can view own profile": id = auth.uid() OR has_role admin)
--   => /admin/alcada-pagamento mostrava o UUID no lugar do nome, e a lista
--      de usuários para atribuir papel saía com o que a RLS liberava
--
-- Aqui: a mesma lista de pessoas_da_alcada (só quem também está na alçada),
-- com e-mail, para quem é admin escolher e para a tabela de papéis exibir.
-- Nada de dado novo: lê profiles, que o admin já enxerga por RLS.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.profiles_da_alcada()
RETURNS TABLE (id uuid, email text, full_name text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT x.id, x.email, x.full_name
    FROM public.profiles x
   WHERE public.has_role(auth.uid(), 'admin')
      OR (EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento eu
                   WHERE eu.user_id = auth.uid() AND eu.ativo)
          AND EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p
                       WHERE p.user_id = x.id AND p.ativo))
   ORDER BY COALESCE(x.full_name, x.email)
$function$;

REVOKE ALL ON FUNCTION public.profiles_da_alcada() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.profiles_da_alcada() TO authenticated;

COMMENT ON FUNCTION public.profiles_da_alcada() IS
  'Perfis para a tela de alçada: o admin vê todos; quem está na alçada vê a lista.';

COMMIT;
