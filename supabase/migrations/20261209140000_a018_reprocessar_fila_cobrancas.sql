-- A-018 / P-06 / D1-CB-02 — a edge processar-fila-cobrancas chamava a RPC
-- processar_fila_cobrancas, declarada em 20260317001356 mas AUSENTE de
-- produção (a versão consta no ledger e o objeto não existe). Resultado: o
-- botão "Processar fila" sempre terminava em 500.
--
-- Reaplica a função (mesmo corpo declarado em 20260317001356) e mais duas
-- garantias:
-- A reivindicação é só do que está pendente E na hora (mesma regra da
-- declaração original).
-- Sem "processando": chk_fila_cobrancas_status aceita só
-- pendente/enviado/falhou/cancelado. O que evita a corrida é o FOR UPDATE SKIP
-- LOCKED dentro do UPDATE ... RETURNING (as linhas ficam travadas até o fim da
-- transação), não um status intermediário.
CREATE OR REPLACE FUNCTION public.processar_fila_cobrancas(p_limite INTEGER DEFAULT 50)
RETURNS TABLE(
  fila_id UUID,
  canal TEXT,
  destinatario TEXT,
  mensagem TEXT,
  cliente_nome TEXT,
  etapa TEXT,
  conta_receber_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
    UPDATE fila_cobrancas fc
       SET processado_em = now()
     WHERE fc.id IN (
       SELECT f.id
         FROM fila_cobrancas f
        WHERE f.status = 'pendente'
          AND (f.agendado_para IS NULL OR f.agendado_para <= now())
        ORDER BY f.prioridade, f.created_at
        LIMIT p_limite
        FOR UPDATE SKIP LOCKED
     )
    RETURNING fc.id, fc.canal, fc.destinatario, fc.mensagem_renderizada,
              fc.cliente_nome, fc.etapa, fc.conta_receber_id;
END;
$$;

REVOKE ALL ON FUNCTION public.processar_fila_cobrancas(INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.processar_fila_cobrancas(INTEGER) TO authenticated, service_role;

COMMENT ON FUNCTION public.processar_fila_cobrancas(INTEGER) IS
  'Reivindica lote da fila de cobrancas para a edge processar-fila-cobrancas (A-018).';
