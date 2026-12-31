CREATE OR REPLACE FUNCTION private.impedimento_desfazer(p_movimentacao_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('codigo', x.codigo, 'motivo', x.motivo, 'rota', x.rota)
    FROM public.movimentacoes m
    LEFT JOIN public.contas_pagar c ON c.id = m.conta_pagar_id,
    LATERAL (VALUES
      (1, m.conta_pagar_desfeita_id IS NOT NULL, 'ja_desfeito', 'Este pagamento já foi desfeito.', NULL),
      (2, m.tipo <> 'saida' OR c.id IS NULL OR m.deleted_at IS NOT NULL, 'nao_e_pagamento', 'Este lançamento não paga uma conta.', NULL),
      (3, c.deleted_at IS NOT NULL OR c.status = 'cancelado', 'conta_fora_de_uso', 'A conta está cancelada ou na lixeira.', NULL),
      (4, m.origem = 'conciliacao' OR c.transacao_conciliada_id IS NOT NULL, 'conciliado',
          'O pagamento está conciliado com o extrato. Desfaça primeiro na tela Conciliação.', '/conciliacao'),
      -- O que foi lançado à mão se desfaz mesmo com PIX na conta, desde que ele não esteja a caminho.
      (5, COALESCE(m.ref_origem, '') LIKE 'pix:%' OR EXISTS (SELECT 1 FROM public.asaas_transfers t
                   WHERE t.conta_pagar_id = c.id AND COALESCE(t.status, '') NOT IN ('DONE', 'FAILED', 'CANCELLED')), 'pix_enviado',
          'O dinheiro saiu por PIX. Peça a devolução a quem recebeu e registre a entrada quando ela chegar.', NULL),
      (6, EXISTS (SELECT 1 FROM public.fechamentos_tributarios f
                   WHERE f.empresa_id = m.empresa_id AND f.status = 'fechado'
                     AND f.ano = extract(year FROM private.dia_do_lancamento(m.data_movimentacao))::int
                     AND f.mes = extract(month FROM private.dia_do_lancamento(m.data_movimentacao))::int), 'mes_fechado',
          'O mês do pagamento está fechado. Reabra em Tributário > Fechamento Mensal.', '/tributario/fechamento-mensal'),
      (7, m.origem IS DISTINCT FROM 'manual', 'nao_manual', 'Só pagamento registrado à mão se desfaz por aqui.', NULL)
    ) x(ordem, vale, codigo, motivo, rota)
   WHERE m.id = p_movimentacao_id AND x.vale
   ORDER BY x.ordem LIMIT 1
$function$
