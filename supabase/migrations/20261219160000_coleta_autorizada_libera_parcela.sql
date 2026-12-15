-- ============================================================================
-- Kit de eventos 0.19.13 (evento 18) — o Finance passa a escutar
-- `compra.coleta_autorizada` para liberar a parcela de gravação externa.
--
-- Antes só `coleta.liberada` cumpria o gatilho `coleta_liberada` de
-- `pagamento_solicitado_parcelas`. O Supply foi instruído pelo coordenador do
-- ecossistema a emitir o evento 18 (`compra.coleta_autorizada`) quando o
-- comprador marca "Liberado para coleta" — com esse nome a parcela nunca
-- liberava e o pagamento ficava preso esperando alguém lembrar de liberar.
--
-- `coleta.liberada` continua mapeado: eventos já gravados em `evento_inbox`
-- (reenvio, reprocessamento) precisam continuar cumprindo o mesmo gatilho.
-- Só o mapeamento muda — nenhuma tabela, coluna ou grant é tocado.
-- ============================================================================

CREATE OR REPLACE FUNCTION private.gatilho_do_evento(p_tipo text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $fn$
  SELECT CASE p_tipo
    WHEN 'triagem.aprovada'        THEN 'triagem_aprovada'
    WHEN 'triagem.ok'              THEN 'triagem_aprovada'
    WHEN 'recebimento.conferido'   THEN 'recebimento_conferido'
    WHEN 'coleta.liberada'         THEN 'coleta_liberada'
    -- evento 18 do kit 0.19.13 (dono: Supply). Mesmo gatilho do nome antigo.
    WHEN 'compra.coleta_autorizada' THEN 'coleta_liberada'
  END
$fn$;
