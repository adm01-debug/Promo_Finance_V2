-- Desfaz 20270101100000_recusa_de_aviso_de_compra_chega_ao_supply.sql
-- O Supply para de receber `compra.aviso_recusado`. A tabela
-- private.avisos_recusados fica: guarda a revisão já publicada de cada recusa,
-- e reaplicar a migration continua de onde parou, sem repetir revisão.
BEGIN;

DROP TRIGGER IF EXISTS recusa_ao_supply ON public.evento_inbox_erros;
DROP TRIGGER IF EXISTS recusa_superada_ao_supply ON public.evento_inbox;
DROP FUNCTION IF EXISTS private.recusa_ao_supply();
DROP FUNCTION IF EXISTS private.recusa_superada_ao_supply();
DROP FUNCTION IF EXISTS private.publica_recusa(uuid, uuid);
DROP FUNCTION IF EXISTS private.texto_da_recusa(text);
DROP FUNCTION IF EXISTS private.motivo_da_recusa(text);

UPDATE public.evento_destinos SET tipos = array_remove(tipos, 'compra.aviso_recusado') WHERE nome = 'supply';

COMMIT;
