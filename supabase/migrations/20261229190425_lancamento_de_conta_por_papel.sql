-- Lançamento ligado a uma conta segue o papel da conta (docs/MATRIZ_PAPEIS.md).
--
-- O papel operacional lança movimentação avulsa, sem aprovação. Lançamento ligado a conta a pagar ou a receber é baixa:
-- administrador ou financeiro, como nas próprias tabelas de contas. Entram duas regras restritivas; as que existem ficam.
-- Funções do banco e o servidor não passam por estas regras.
DROP POLICY IF EXISTS lancamento_de_conta_insere ON public.movimentacoes;
CREATE POLICY lancamento_de_conta_insere ON public.movimentacoes AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    (conta_pagar_id IS NULL AND conta_receber_id IS NULL)
    OR (SELECT public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[]))
  );
DROP POLICY IF EXISTS lancamento_de_conta_muda ON public.movimentacoes;
CREATE POLICY lancamento_de_conta_muda ON public.movimentacoes AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (
    (conta_pagar_id IS NULL AND conta_receber_id IS NULL)
    OR (SELECT public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[]))
  )
  WITH CHECK (
    (conta_pagar_id IS NULL AND conta_receber_id IS NULL)
    OR (SELECT public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[]))
  );
