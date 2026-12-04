-- Etapas 039 e 040 de docs/qa/04-PLANO.md (ACH-RLS-01): tira a escrita sem
-- papel de `notas_fiscais_ocr` e `fechamentos_tributarios`.
--
-- Medido em produção em 2026-12-03 (pg_policies, projeto bwwbeyolnnzzppeuhgkcd):
--
--   notas_fiscais_ocr  -> 5 policies, NENHUMA de INSERT.
--     notas_fiscais_ocr_acesso            ALL     USING/WITH CHECK empresa_acessivel(empresa_id)
--     Usuários atualizam suas próprias... UPDATE  USING/WITH CHECK empresa_acessivel(empresa_id)
--     Admins deletam NFs OCR              DELETE  has_role(admin) AND empresa_acessivel
--     notas_fiscais_ocr_all_admin         ALL     profiles.role IN (admin, super_admin)   [etapa 050]
--     notas_fiscais_ocr_select_own        SELECT  profiles.empresa_id / profiles.role     [etapa 050]
--   O INSERT de hoje passa SÓ pela `_acesso`. Dropá-la sem criar a policy de
--   INSERT faz o upload do OCR parar: processar-nf-ocr cria o cliente com a
--   service role key mas repassa o header do usuário
--   (supabase/functions/processar-nf-ocr/index.ts), então o INSERT corre como
--   `authenticated` e RLS se aplica. Por isso o CREATE vem antes do DROP.
--
--   fechamentos_tributarios -> 6 policies.
--     fechamentos_insert  INSERT  WITH CHECK empresa_acessivel(empresa_id)
--     fechamentos_update  UPDATE  USING/WITH CHECK empresa_acessivel(empresa_id)
--   O front só lê (src/hooks/useFechamentoTributario.ts); a escrita roda em
--   executar-fechamento-tributario com service role, que ignora RLS. Endurecer
--   INSERT/UPDATE não quebra o fechamento automático.
--
-- Papéis: quem já gerencia essas tabelas no repo é admin/financeiro/operacional
-- (mesmo vocabulário de `Operacional+ can manage clientes` e das policies de
-- boletos). A troca de rótulos é a etapa 016 e não se antecipa aqui.
--
-- Policies permissivas somam em OR: `notas_fiscais_ocr_all_admin` e
-- `fechamentos_tributarios_all_admin` continuam concedendo tudo a admin pelo
-- dialeto profiles — são a etapa 050, intocadas de propósito. A correção aqui
-- é remover a permissiva frouxa, não endurecer as outras.
--
-- Contagens: notas_fiscais_ocr 5 -> 5 (sai _acesso, entra _insert e _select);
-- fechamentos_tributarios continua 6. Total do schema 589 -> 589.
--
-- Reverter: DROP POLICY notas_fiscais_ocr_insert/_select e restauração de
-- `CREATE POLICY notas_fiscais_ocr_acesso ON public.notas_fiscais_ocr TO
-- authenticated USING (public.empresa_acessivel(empresa_id)) WITH CHECK
-- (public.empresa_acessivel(empresa_id))`, mais o par fechamentos_*
-- original (texto em pg_policies, colado no bloco 039/040 do ledger).

DO $mig$
BEGIN
  -- 039: notas_fiscais_ocr ---------------------------------------------------
  EXECUTE $p$
    CREATE POLICY notas_fiscais_ocr_insert
      ON public.notas_fiscais_ocr
      AS PERMISSIVE
      FOR INSERT
      TO authenticated
      WITH CHECK (
        public.has_any_role(auth.uid(), ARRAY['admin','financeiro','operacional']::app_role[])
        AND public.empresa_acessivel(empresa_id)
      )
  $p$;

  EXECUTE $p$
    CREATE POLICY notas_fiscais_ocr_select
      ON public.notas_fiscais_ocr
      AS PERMISSIVE
      FOR SELECT
      TO authenticated
      USING (public.empresa_acessivel(empresa_id))
  $p$;

  EXECUTE 'DROP POLICY IF EXISTS "Usuários atualizam suas próprias NFs OCR" ON public.notas_fiscais_ocr';
  EXECUTE $p$
    CREATE POLICY "Usuários atualizam suas próprias NFs OCR"
      ON public.notas_fiscais_ocr
      AS PERMISSIVE
      FOR UPDATE
      TO authenticated
      USING (
        public.has_any_role(auth.uid(), ARRAY['admin','financeiro','operacional']::app_role[])
        AND public.empresa_acessivel(empresa_id)
      )
      WITH CHECK (
        public.has_any_role(auth.uid(), ARRAY['admin','financeiro','operacional']::app_role[])
        AND public.empresa_acessivel(empresa_id)
      )
  $p$;

  EXECUTE 'DROP POLICY IF EXISTS notas_fiscais_ocr_acesso ON public.notas_fiscais_ocr';

  -- 040: fechamentos_tributarios --------------------------------------------
  EXECUTE 'DROP POLICY IF EXISTS fechamentos_insert ON public.fechamentos_tributarios';
  EXECUTE $p$
    CREATE POLICY fechamentos_insert
      ON public.fechamentos_tributarios
      AS PERMISSIVE
      FOR INSERT
      TO authenticated
      WITH CHECK (
        public.has_any_role(auth.uid(), ARRAY['admin','financeiro']::app_role[])
        AND public.empresa_acessivel(empresa_id)
      )
  $p$;

  EXECUTE 'DROP POLICY IF EXISTS fechamentos_update ON public.fechamentos_tributarios';
  EXECUTE $p$
    CREATE POLICY fechamentos_update
      ON public.fechamentos_tributarios
      AS PERMISSIVE
      FOR UPDATE
      TO authenticated
      USING (
        public.has_any_role(auth.uid(), ARRAY['admin','financeiro']::app_role[])
        AND public.empresa_acessivel(empresa_id)
      )
      WITH CHECK (
        public.has_any_role(auth.uid(), ARRAY['admin','financeiro']::app_role[])
        AND public.empresa_acessivel(empresa_id)
      )
  $p$;
END
$mig$
