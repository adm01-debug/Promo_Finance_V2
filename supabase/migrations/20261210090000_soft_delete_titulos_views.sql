-- D1-CP-08 / D1-CR-14: a exclusão de título deixa de ser física e passa a ser
-- soft delete (`deleted_at`). As views de painel são o caminho de leitura da
-- tela de Contas a Pagar/Receber; sem o filtro, o título "excluído" continua
-- aparecendo na listagem e nos totais.
--
-- Recriadas a partir da definição efetiva em produção (mesmas colunas, mesma
-- ordem, mesmo security_invoker) — a única diferença é o predicado novo.

CREATE OR REPLACE VIEW public.vw_contas_pagar_painel
WITH (security_invoker = 'on') AS
 SELECT cp.id,
    cp.descricao,
    cp.valor,
    cp.data_vencimento,
    cp.data_pagamento,
    cp.status,
    cp.fornecedor_id,
    cp.user_id,
    cp.created_at,
    cp.updated_at,
    cp.empresa_id,
    cp.categoria_id,
    cp.centro_custo_id,
    cp.forma_pagamento,
    cp.conta_bancaria_id,
    cp.numero_documento,
    cp.observacoes,
    cp.valor_pago,
    cp.juros,
    cp.multa,
    cp.desconto,
    cp.recorrente,
    cp.parcela_atual,
    cp.total_parcelas,
    cp.anexo_url,
    cp.metadata,
    cp.categoria,
    cp.fornecedor_nome,
    cp.categoria_nome,
    cp.centro_resultado,
    cp.aprovado_por,
    cp.tipo_cobranca,
    f.razao_social AS fornecedor_razao_social,
    f.nome_fantasia AS fornecedor_nome_fantasia,
    COALESCE(cp.fornecedor_nome, f.razao_social::text, 'Fornecedor não identificado'::text) AS fornecedor_nome_display,
    cc.nome AS centro_custo_nome,
    cb.banco AS conta_bancaria_nome
   FROM contas_pagar cp
     LEFT JOIN fornecedores f ON cp.fornecedor_id = f.id
     LEFT JOIN centros_custo cc ON cp.centro_custo_id = cc.id
     LEFT JOIN contas_bancarias cb ON cp.conta_bancaria_id = cb.id
  WHERE cp.deleted_at IS NULL;


COMMENT ON VIEW public.vw_contas_pagar_painel IS
  'Painel de contas a pagar. Exclui títulos com deleted_at (D1-CP-08).';

CREATE OR REPLACE VIEW public.vw_contas_receber_painel
WITH (security_invoker = 'on') AS
 SELECT cr.id,
    cr.descricao,
    cr.valor,
    cr.data_vencimento,
    cr.data_recebimento,
    cr.status,
    cr.cliente_id,
    cr.user_id,
    cr.created_at,
    cr.updated_at,
    cr.empresa_id,
    cr.categoria_id,
    cr.centro_custo_id,
    cr.forma_recebimento,
    cr.conta_bancaria_id,
    cr.numero_documento,
    cr.observacoes,
    cr.valor_recebido,
    cr.juros,
    cr.multa,
    cr.desconto,
    cr.recorrente,
    cr.parcela_atual,
    cr.total_parcelas,
    cr.anexo_url,
    cr.score,
    cr.metadata,
    cr.cliente_nome,
    cr.etapa_cobranca,
    cr.tipo_cobranca,
    cr.numero_parcela_atual,
    cr.valor_desconto,
        CASE
            WHEN pode_ver_dado_sensivel() THEN cr.chave_pix
            ELSE mascarar_chave_pix(cr.chave_pix)
        END AS chave_pix,
    cr.data_emissao,
    cr.categoria_nome,
    cl.razao_social AS cliente_razao_social,
    cl.nome_fantasia AS cliente_nome_fantasia,
    COALESCE(cr.cliente_nome, cl.razao_social, 'Cliente não identificado'::text) AS cliente_nome_display,
    cc.nome AS centro_custo_nome,
    cb.banco AS conta_bancaria_nome
   FROM contas_receber cr
     LEFT JOIN clientes cl ON cr.cliente_id = cl.id
     LEFT JOIN centros_custo cc ON cr.centro_custo_id = cc.id
     LEFT JOIN contas_bancarias cb ON cr.conta_bancaria_id = cb.id
  WHERE cr.deleted_at IS NULL;


COMMENT ON VIEW public.vw_contas_receber_painel IS
  'Painel de contas a receber. Exclui títulos com deleted_at (D1-CR-14).';