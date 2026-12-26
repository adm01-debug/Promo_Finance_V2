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

-- 1. Empresa, com os mesmos administradores da atual e a mesma faixa de aprovação.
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
  SELECT ue.user_id, n.id, ue.role, true
    FROM nova n
    CROSS JOIN base b
    JOIN public.user_empresas ue ON ue.empresa_id = b.id AND ue.ativo AND ue.role = 'admin'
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
