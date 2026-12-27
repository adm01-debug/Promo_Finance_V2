-- Visualizador e contador só leem (docs/MATRIZ_PAPEIS.md). E121.
--
-- A regra entra como RESTRICTIVE, só para gravar: quem grava é administrador, financeiro ou
-- operacional. As regras que já existem continuam valendo por cima, e a leitura não muda.
-- De fora, por serem da própria pessoa: filtros salvos, pedido de LGPD, pedido de aprovação e
-- os registros de erro e de uso que a tela envia.

DO $$
DECLARE
  t text;
  c_grava constant text := '(SELECT public.has_any_role((SELECT auth.uid()), ARRAY[''admin'', ''financeiro'', ''operacional'']::public.app_role[]))';
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'acoes_recomendadas', 'acordos_parcelamento', 'alertas_preditivos', 'alertas_tributarios', 'anexos_financeiros',
    'budgets', 'categorias', 'clientes', 'configuracoes_duplicidade', 'conformidade_snapshots', 'contratos',
    'custom_field_definitions', 'custom_field_values', 'divergencias_conciliacao', 'elisao_alertas',
    'elisao_creditos_auditoria', 'elisao_simulacoes_regime', 'elisao_tarefas_acionaveis', 'entregas_obrigacoes',
    'evidencias_pacotes', 'execucoes_cobranca', 'fluxos_aprovacao_niveis', 'formas_pagamento', 'historico_cobranca',
    'historico_cobranca_whatsapp', 'lancamentos_contabeis', 'metas_financeiras', 'nfe_recebidas', 'operacoes_icms',
    'partidas_contabeis', 'plano_contas', 'projecoes_reforma', 'regimes_simulados', 'regimes_tributarios',
    'regras_conciliacao', 'regras_contabilizacao_automatica', 'regras_duplicidade', 'regras_roteamento_financeiro',
    'regua_cobranca_status', 'resumos_executivos_semanais', 'simulacao_tributos_detalhados', 'simulacoes',
    'sped_contabil_arquivos', 'split_payment_transacoes', 'transferencias', 'vendedores',
    'verificacoes_conformidade', 'whatsapp_conversas']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS so_leitura_nao_insere ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS so_leitura_nao_muda ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS so_leitura_nao_apaga ON public.%I', t);
    EXECUTE format('CREATE POLICY so_leitura_nao_insere ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (%s)', t, c_grava);
    EXECUTE format('CREATE POLICY so_leitura_nao_muda ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (%s)', t, c_grava);
    EXECUTE format('CREATE POLICY so_leitura_nao_apaga ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (%s)', t, c_grava);
  END LOOP;
END $$;

-- As duas regras "admin_all": o que é dos outros fica com o administrador. A própria pessoa
-- segue pelas regras dela, e filtro compartilhado continua visível para a empresa.
ALTER POLICY saved_filters_admin_all ON public.saved_filters
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
ALTER POLICY solicitacoes_lgpd_admin_all ON public.solicitacoes_lgpd
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

-- Transferência do Asaas: nenhuma tela grava, só o servidor.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.asaas_transfers FROM anon, authenticated;

-- Comprovante oficial do PIX: o servidor guarda, a empresa lê. Mesmo modelo de
-- `bloqueia_insert_direto_financeiro`.
DROP POLICY IF EXISTS comprovante_pix_so_servidor_insere ON storage.objects;
CREATE POLICY comprovante_pix_so_servidor_insere ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (bucket_id <> 'comprovantes-financeiro');
DROP POLICY IF EXISTS comprovante_pix_so_servidor_muda ON storage.objects;
CREATE POLICY comprovante_pix_so_servidor_muda ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (bucket_id <> 'comprovantes-financeiro') WITH CHECK (bucket_id <> 'comprovantes-financeiro');
DROP POLICY IF EXISTS comprovante_pix_so_servidor_apaga ON storage.objects;
CREATE POLICY comprovante_pix_so_servidor_apaga ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
  USING (bucket_id <> 'comprovantes-financeiro');
