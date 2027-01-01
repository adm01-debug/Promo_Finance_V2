-- Acordo cancelado devolve os titulos para a cobranca.
--
-- Causa: useAcordosParcelamento cancela o acordo e grava os titulos dele como
-- 'pendente', e a tela avisa que "as contas voltam a ser cobradas pela regua".
-- A matriz de 20261211091000 nao tinha em_acordo -> pendente: o banco recusava,
-- o front so registrava no log, e o titulo ficava em acordo para sempre, fora da
-- regua de cobranca.
--
-- O que muda: a transicao passa a valer quando o acordo do titulo foi cancelado
-- e nenhum outro acordo o segura. Fora disso continua recusada.
-- Volta: supabase/volta/20270101110000_acordo_cancelado_volta_a_cobrar.volta.sql

CREATE OR REPLACE FUNCTION private.contas_receber_transicao_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $function$
DECLARE
  v_permitidos text[];
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  -- Acordo desfeito: o titulo volta para a cobranca. So quando houve acordo
  -- cancelado e nenhum outro acordo segura o titulo. Quem ja recebeu parcela
  -- volta como parcial, para nao ser cobrado de novo pelo valor cheio.
  IF OLD.status = 'em_acordo' AND NEW.status = 'pendente'
     AND EXISTS (SELECT 1 FROM public.acordos_parcelamento a
                  WHERE OLD.id = ANY (a.contas_receber_ids) AND a.status = 'cancelado')
     AND NOT EXISTS (SELECT 1 FROM public.acordos_parcelamento a
                      WHERE OLD.id = ANY (a.contas_receber_ids) AND a.status IS DISTINCT FROM 'cancelado')
  THEN
    IF COALESCE(OLD.valor_recebido, 0) > 0 THEN
      NEW.status := 'parcial';
    END IF;
    RETURN NEW;
  END IF;

  -- 'recebido' e 'pago' sao os dois vocabularios vivos (a conciliacao grava
  -- 'pago' desde 20261206130000; o sync de movimentacao ainda grava 'recebido')
  -- e aceitam as mesmas saidas. A unificacao dos dois e decisao pendente do
  -- dono e nao pertence a esta etapa.
  v_permitidos := CASE OLD.status
    WHEN 'pendente' THEN ARRAY['recebido','pago','parcial','cancelado','em_acordo','vencido','atrasado']
    WHEN 'vencido'  THEN ARRAY['recebido','pago','parcial','cancelado','em_acordo','atrasado','pendente']
    WHEN 'atrasado' THEN ARRAY['recebido','pago','parcial','cancelado','em_acordo','vencido','pendente']
    WHEN 'parcial'  THEN ARRAY['recebido','pago','cancelado','em_acordo','vencido','atrasado','pendente']
    WHEN 'em_acordo' THEN ARRAY['recebido','pago','parcial','cancelado']
    WHEN 'recebido' THEN ARRAY['parcial']
    WHEN 'pago'     THEN ARRAY['parcial']
    WHEN 'cancelado' THEN ARRAY[]::text[]
    ELSE ARRAY['recebido','pago','parcial','cancelado','em_acordo','vencido','atrasado','pendente']
  END;

  IF NOT (NEW.status = ANY (v_permitidos)) THEN
    RAISE EXCEPTION 'Transicao de status invalida em contas_receber: % -> %',
      OLD.status, NEW.status
      USING ERRCODE = '42501',
            HINT = 'Transicoes permitidas a partir de ' || OLD.status || ': '
                   || COALESCE(array_to_string(v_permitidos, ', '), 'nenhuma (status terminal)') || '. '
                   || 'Em acordo so sai por quitacao (recebido/pago), parcial ou cancelamento do titulo ou do acordo.';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.contas_receber_transicao_status() FROM PUBLIC, anon, authenticated;
