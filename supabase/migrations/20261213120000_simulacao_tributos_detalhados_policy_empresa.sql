-- Policy de escopo direto por empresa em simulacao_tributos_detalhados.
-- Contexto: a tela de detalhe por tributo da simulação de elisão fiscal grava e lê as linhas
-- (simulacao_id = elisao_simulacoes_regime.id) e o cenário NÃO existe na tabela `simulacoes`,
-- que era a única referência da policy antiga `sim_trib_acesso` (EXISTS em simulacoes) —
-- por isso, com ela sozinha, o INSERT/SELECT dessas linhas era negado pelo RLS.
-- `sim_trib_empresa`: FOR ALL TO authenticated, USING e WITH CHECK empresa_acessivel(empresa_id).
-- `sim_trib_acesso` é mantida (policies permissivas somam por OR).
-- JÁ APLICADA em produção (aprovada pelo dono); este arquivo só versiona o estado do banco.
-- Idempotente: DROP IF EXISTS antes do CREATE.

-- A coluna também foi criada direto em produção; o replay do zero precisa dela antes da policy.
ALTER TABLE public.simulacao_tributos_detalhados ADD COLUMN IF NOT EXISTS empresa_id uuid;

DROP POLICY IF EXISTS sim_trib_empresa ON public.simulacao_tributos_detalhados;
CREATE POLICY sim_trib_empresa ON public.simulacao_tributos_detalhados
  FOR ALL TO authenticated
  USING (empresa_acessivel(empresa_id))
  WITH CHECK (empresa_acessivel(empresa_id));
