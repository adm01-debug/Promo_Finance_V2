-- Fecha as 14 FKs sem indice que o gate 17_fk_sem_indice.sql encontra no replay
-- (etapa 034/035). Producao tem so 2 dessas -- analises_credito.cliente_id e
-- pedidos_compra.aprovado_por, cobertas pela 20261209094000 -- porque parte das
-- migrations foi aplicada a mao lá com indices que nunca voltaram para o repo.
-- O replay e o contrato do CI: toda migration tem que entregar um banco em que o
-- gate passe, senao o gate nasce vermelho em qualquer PR.
--
-- CREATE INDEX IF NOT EXISTS: idempotente e sem efeito onde o indice ja existe.

CREATE INDEX IF NOT EXISTS idx_alert_configurations_empresa_id    ON public.alert_configurations (empresa_id);
CREATE INDEX IF NOT EXISTS idx_alerts_empresa_id                 ON public.alerts (empresa_id);
CREATE INDEX IF NOT EXISTS idx_aprovacao_assinaturas_user_id     ON public.aprovacao_assinaturas (user_id);
CREATE INDEX IF NOT EXISTS idx_asaas_payment_links_empresa_id    ON public.asaas_payment_links (empresa_id);
CREATE INDEX IF NOT EXISTS idx_bitrix_field_mappings_empresa_id  ON public.bitrix_field_mappings (empresa_id);
CREATE INDEX IF NOT EXISTS idx_bitrix_sync_logs_empresa_id       ON public.bitrix_sync_logs (empresa_id);
CREATE INDEX IF NOT EXISTS idx_bloqueios_duplicidade_empresa_id  ON public.bloqueios_duplicidade (empresa_id);
CREATE INDEX IF NOT EXISTS idx_contratos_empresa_id              ON public.contratos (empresa_id);
CREATE INDEX IF NOT EXISTS idx_custom_field_definitions_empresa  ON public.custom_field_definitions (empresa_id);
CREATE INDEX IF NOT EXISTS idx_elisao_creditos_auditoria_nota_id ON public.elisao_creditos_auditoria (nota_id);
CREATE INDEX IF NOT EXISTS idx_execucoes_cobranca_empresa_id     ON public.execucoes_cobranca (empresa_id);
CREATE INDEX IF NOT EXISTS idx_fila_cobrancas_empresa_id         ON public.fila_cobrancas (empresa_id);
CREATE INDEX IF NOT EXISTS idx_regras_contab_auto_categoria_id   ON public.regras_contabilizacao_automatica (categoria_id);
CREATE INDEX IF NOT EXISTS idx_simulacoes_executada_por          ON public.simulacoes (executada_por);
