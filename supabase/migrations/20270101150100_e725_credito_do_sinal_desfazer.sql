-- Desfazer da E725 (20270101150000). Volta o esquema ao estado anterior e NÃO
-- apaga crédito nenhum: as tabelas de crédito ficam, só deixam de ser usadas.
DROP TRIGGER IF EXISTS trg_contas_receber_cancelado_vira_credito ON public.contas_receber;
DROP FUNCTION IF EXISTS private.contas_receber_cancelado_vira_credito();
DROP FUNCTION IF EXISTS public.abater_credito_no_pedido(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.abrir_credito_de_sinal_cancelado(uuid, text);
DROP FUNCTION IF EXISTS private.credito_de_sinal_ja_existe(uuid);
DROP TABLE IF EXISTS public.creditos_sinal_uso;
DROP TABLE IF EXISTS public.creditos_sinal;
