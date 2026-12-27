-- E273 — empresa pagadora real para o pedido de pagamento do Promo Supply.
--
-- O Finance só paga pela empresa cujo CNPJ vem no pedido (regra B6) e recusa CNPJ
-- que não conhece. A única empresa cadastrada até aqui é a de teste, com CNPJ
-- inválido: todo pedido real do Supply seria recusado.
--
-- Origem do CNPJ: cadastro de empresa do Promo Supply (tabela `tenants`, conferido em
-- 26/12/2026). Nada foi digitado. As outras empresas emissoras dependem do dono.
--
-- A empresa de teste continua como está, com as contas dela.

-- 1. Empresa, com quem já administra ou cuida do financeiro nas outras e a mesma faixa de
-- aprovação. Usuário de teste (domínio reservado .invalid) fica só na empresa de teste.
-- Em banco novo (sem a empresa de teste) nada é inserido.
WITH base AS (
  SELECT id, user_id FROM public.empresas
   WHERE id = '610db558-22b8-45e9-821f-f203cca01c3a'
),
nova AS (
  INSERT INTO public.empresas (user_id, razao_social, nome_fantasia, cnpj, sigla, ativo, is_padrao)
  SELECT b.user_id, 'Brasil Marcas', 'Brasil Marcas', '36835552000167', 'BM', true, false
    FROM base b
   WHERE NOT EXISTS (
           SELECT 1 FROM public.empresas e
            WHERE regexp_replace(COALESCE(e.cnpj, ''), '\D', '', 'g') = '36835552000167')
  RETURNING id
),
vinculos AS (
  INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
  SELECT DISTINCT ON (ue.user_id) ue.user_id, n.id,
         CASE WHEN ue.role = 'admin' THEN ue.role ELSE 'financeiro'::public.app_role END, true
    FROM nova n
    JOIN public.user_empresas ue ON ue.empresa_id <> n.id AND ue.ativo
    JOIN public.empresas e ON e.id = ue.empresa_id AND e.ativo
    JOIN auth.users u ON u.id = ue.user_id AND u.email NOT ILIKE '%.invalid'
   WHERE ue.role IN ('admin', 'financeiro')
      OR EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p WHERE p.user_id = ue.user_id AND p.ativo)
   ORDER BY ue.user_id, (ue.role = 'admin') DESC
  ON CONFLICT (user_id, empresa_id) DO NOTHING
  RETURNING 1
)
INSERT INTO public.configuracoes_aprovacao (empresa_id, valor_minimo_aprovacao, aprovadores_obrigatorios, ativo)
SELECT id, private.alcada_limite_analista(), 1, true FROM nova;

-- 2. O mesmo fornecedor pode atender mais de uma empresa do grupo. Com o CNPJ único
-- na tabela inteira, o segundo pedido (por outra pagadora) morria por duplicidade.
ALTER TABLE public.fornecedores DROP CONSTRAINT IF EXISTS fornecedores_cnpj_key;
CREATE UNIQUE INDEX IF NOT EXISTS fornecedores_empresa_cnpj_key
  ON public.fornecedores (COALESCE(empresa_id, '00000000-0000-0000-0000-000000000000'::uuid), cnpj);

-- 3. Quem recebe papel de alçada enxerga as contas que vai aprovar: entra nas empresas que
-- o administrador que deu o papel administra. Vínculo que alguém desligou não é religado.
CREATE OR REPLACE FUNCTION private.papel_alcada_vincula_empresas()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.user_empresas (user_id, empresa_id, role, ativo)
  SELECT NEW.user_id, adm.empresa_id, 'financeiro', true
    FROM public.user_empresas adm
    JOIN public.empresas e ON e.id = adm.empresa_id AND e.ativo
    JOIN auth.users u ON u.id = NEW.user_id AND u.email NOT ILIKE '%.invalid'
   WHERE adm.user_id = auth.uid() AND adm.ativo AND adm.role = 'admin'
  ON CONFLICT (user_id, empresa_id) DO NOTHING;
  RETURN NULL;
END
$function$;
REVOKE ALL ON FUNCTION private.papel_alcada_vincula_empresas() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_papel_alcada_vincula_empresas ON public.papeis_alcada_pagamento;
CREATE TRIGGER trg_papel_alcada_vincula_empresas
  AFTER INSERT OR UPDATE OF ativo ON public.papeis_alcada_pagamento
  FOR EACH ROW WHEN (NEW.ativo)
  EXECUTE FUNCTION private.papel_alcada_vincula_empresas();
