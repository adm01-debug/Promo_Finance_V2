-- Quem cria uma empresa passa a ter vínculo com ela em `user_empresas`.
--
-- Sem isso a empresa nascia órfã: não há gatilho em `empresas`, e a policy de
-- `user_empresas` exige `empresa_acessivel(empresa_id)` — que só é verdadeira
-- para quem já tem vínculo. Nem o admin conseguia se vincular pelo cliente, e
-- as tabelas protegidas por `empresa_acessivel` negavam a empresa nova.
--
-- RLS preservada (nenhuma policy muda):
--   * só o próprio usuário que está inserindo (auth.uid()) é vinculado;
--   * só com papel global admin ou financeiro — quem cria pela policy
--     "Owner manage empresas" sem esses papéis continua sem vínculo;
--   * sem usuário (service_role, seed, SQL direto) nada é feito.
--
-- A função fica em `private`, fora do alcance do PostgREST.

CREATE OR REPLACE FUNCTION private.vincular_criador_empresa()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_usuario uuid := auth.uid();
  v_papel public.app_role;
BEGIN
  IF v_usuario IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.has_role(v_usuario, 'admin'::public.app_role) THEN
    v_papel := 'admin';
  ELSIF public.has_role(v_usuario, 'financeiro'::public.app_role) THEN
    v_papel := 'financeiro';
  ELSE
    RETURN NEW;
  END IF;

  INSERT INTO public.user_empresas (user_id, empresa_id, role)
  VALUES (v_usuario, NEW.id, v_papel)
  ON CONFLICT (user_id, empresa_id) DO NOTHING;

  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION private.vincular_criador_empresa() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_empresas_vincula_criador ON public.empresas;
CREATE TRIGGER trg_empresas_vincula_criador
  AFTER INSERT ON public.empresas
  FOR EACH ROW EXECUTE FUNCTION private.vincular_criador_empresa();
