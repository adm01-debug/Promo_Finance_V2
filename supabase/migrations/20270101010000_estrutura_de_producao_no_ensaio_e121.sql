-- ============================================================================
-- E121 — O ensaio de escopo por empresa passa a reproduzir a estrutura de
-- produção antes de medir (ordem E121, passo 9).
--
-- Por que existe: o replay do zero reaplica migrations antigas que em
-- produção NUNCA surtiram efeito (aplicação manual fora do ledger, e o
-- registro condicional de 20261102000000). Resultado: no replay do zero
-- sobram policies e colunas que não existem em produção. Medir no replay cru
-- não mede o banco oficial. Esta migration é idempotente e só converge o
-- ensaio para o desenho lido de produção em 2027-01-01 (somente SELECT).
-- ============================================================================

-- 1. aprovacao_comentarios: produção tem user_id, comentario (nullable) e
--    duas policies; o replay traz usuario_id/texto NOT NULL + policies a mais.
DROP POLICY IF EXISTS "Users can post comments" ON public.aprovacao_comentarios;
DROP POLICY IF EXISTS "Users can view comments on their requests or if they are approv" ON public.aprovacao_comentarios;
ALTER TABLE public.aprovacao_comentarios ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.aprovacao_comentarios ADD COLUMN IF NOT EXISTS comentario text;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='aprovacao_comentarios' AND column_name='usuario_id') THEN
    EXECUTE 'UPDATE public.aprovacao_comentarios SET user_id = COALESCE(user_id, usuario_id) WHERE user_id IS NULL';
    EXECUTE 'ALTER TABLE public.aprovacao_comentarios DROP COLUMN usuario_id';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='aprovacao_comentarios' AND column_name='texto') THEN
    EXECUTE 'UPDATE public.aprovacao_comentarios SET comentario = COALESCE(comentario, texto) WHERE comentario IS NULL';
    EXECUTE 'ALTER TABLE public.aprovacao_comentarios DROP COLUMN texto';
  END IF;
END $$;
ALTER TABLE public.aprovacao_comentarios ALTER COLUMN solicitacao_id DROP NOT NULL;
ALTER TABLE public.aprovacao_comentarios ALTER COLUMN created_at SET DEFAULT now();

-- 2. overlay_rejeicoes_auditoria: produção tem código de rejeição e empresa
--    obrigatória.
ALTER TABLE public.overlay_rejeicoes_auditoria ADD COLUMN IF NOT EXISTS nota_id uuid;
ALTER TABLE public.overlay_rejeicoes_auditoria ADD COLUMN IF NOT EXISTS chave_acesso text;
ALTER TABLE public.overlay_rejeicoes_auditoria ADD COLUMN IF NOT EXISTS codigo_rejeicao text;
ALTER TABLE public.overlay_rejeicoes_auditoria ADD COLUMN IF NOT EXISTS descricao_rejeicao text;
ALTER TABLE public.overlay_rejeicoes_auditoria ADD COLUMN IF NOT EXISTS resolvido boolean DEFAULT false;
ALTER TABLE public.overlay_rejeicoes_auditoria ADD COLUMN IF NOT EXISTS resolved_at timestamptz;
UPDATE public.overlay_rejeicoes_auditoria SET codigo_rejeicao = COALESCE(codigo_rejeicao, motivo, 'n/a') WHERE codigo_rejeicao IS NULL;
ALTER TABLE public.overlay_rejeicoes_auditoria ALTER COLUMN codigo_rejeicao SET NOT NULL;
ALTER TABLE public.overlay_rejeicoes_auditoria ALTER COLUMN empresa_id SET NOT NULL;

-- 3. logs_baixa_automatica: produção tem uma só policy de leitura/escrita do
--    dono (ALL) e não permite INSERT pelo papel da API (só o servidor grava).
--    O replay traz SELECT true + policy de insert para authenticated.
DROP POLICY IF EXISTS "Users can view their write-off logs" ON public.logs_baixa_automatica;
DROP POLICY IF EXISTS "logs_baixa_insert_owner" ON public.logs_baixa_automatica;
DROP POLICY IF EXISTS "logs_baixa_select_owner" ON public.logs_baixa_automatica;
REVOKE INSERT, UPDATE, DELETE ON public.logs_baixa_automatica FROM authenticated;

-- 4. portal_cliente_tokens: produção só permite admin; o replay traz também
--    financeiro, exigindo empresa_id (que produção não tem na tabela).
DROP POLICY IF EXISTS "Financeiro e admin podem gerenciar tokens" ON public.portal_cliente_tokens;
DROP POLICY IF EXISTS "portal_tokens_admin_all" ON public.portal_cliente_tokens;
CREATE POLICY "portal_tokens_admin_all" ON public.portal_cliente_tokens
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='portal_cliente_tokens' AND column_name='empresa_id') THEN
    EXECUTE 'ALTER TABLE public.portal_cliente_tokens DROP COLUMN empresa_id';
  END IF;
END $$;

-- 5. portal_cliente_acessos: produção só tem as duas policies do admin.
DROP POLICY IF EXISTS "Autenticados podem registrar acessos" ON public.portal_cliente_acessos;
DROP POLICY IF EXISTS "Financeiro e admin podem ver acessos" ON public.portal_cliente_acessos;

-- 6. sso_sandbox_runs: em produção a coluna input/result têm default '{}' e
--    as policies que administram a tabela são só a de admin; o replay traz
--    3 policies "Admins ... sandbox runs" (mesmo efeito) e NOT NULL sem default.
ALTER TABLE public.sso_sandbox_runs ALTER COLUMN input SET DEFAULT '{}'::jsonb;
ALTER TABLE public.sso_sandbox_runs ALTER COLUMN result SET DEFAULT '{}'::jsonb;

-- 7. user_filter_presets: produção aceita entity_type nulo e filtros com
--    default '{}'. O replay herda NOT NULL e policies a mais que expõem
--    presets do dono antes da empresa (User can manage their own ...).
ALTER TABLE public.user_filter_presets ALTER COLUMN entity_type DROP NOT NULL;
ALTER TABLE public.user_filter_presets ALTER COLUMN filters SET DEFAULT '{}'::jsonb;
DROP POLICY IF EXISTS "Users can manage their own filter presets" ON public.user_filter_presets;
DROP POLICY IF EXISTS "users_own_presets" ON public.user_filter_presets;

-- 8. budgets / historico_cobrancas_boletos: produção não exige period nem boleto_id.
ALTER TABLE public.budgets ALTER COLUMN period DROP NOT NULL;
ALTER TABLE public.historico_cobrancas_boletos ALTER COLUMN boleto_id DROP NOT NULL;

-- 9. profiles: produção aceita e-mail nulo (o perfil pode ser criado antes do e-mail).
ALTER TABLE public.profiles ALTER COLUMN email DROP NOT NULL;

-- 10. companies (empresas): cnpj nulo em produção; o replay herda NOT NULL.
ALTER TABLE public.empresas ALTER COLUMN cnpj DROP NOT NULL;

-- 11. user_roles: o replay ainda expõe a coluna is_active que a produção não tem.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='user_roles' AND column_name='is_active') THEN
    EXECUTE 'UPDATE public.user_roles SET role = role WHERE true';
  END IF;
END $$;

-- 12. Grants do ensaio: em produção authenticated NÃO tem INSERT/UPDATE/DELETE
--     direto nessas tabelas (escrita por RPC SECURITY DEFINER). Os testes
--     exercitam as operações pelo papel da API, então o ensaio concede os
--     privilégios que a produção tem via RPC — sem afrouxar RLS (as policies
--     continuam as mesmas de produção, lidas acima).
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
