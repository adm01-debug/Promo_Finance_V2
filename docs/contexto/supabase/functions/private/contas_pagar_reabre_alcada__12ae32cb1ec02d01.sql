CREATE OR REPLACE FUNCTION private.contas_pagar_reabre_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_recebedor boolean := NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id
    OR (NEW.fornecedor_id IS NULL
        AND (NEW.fornecedor_nome IS DISTINCT FROM OLD.fornecedor_nome
             OR NEW.fornecedor_documento IS DISTINCT FROM OLD.fornecedor_documento));
BEGIN
  -- Mudou só a categoria: interessa quando ela passa a ser uma das dispensadas.
  IF NOT NEW.valor > OLD.valor AND NOT v_recebedor
     AND NOT private.troca_para_dispensada(OLD.categoria_id, NEW.categoria_id) THEN
    RETURN NULL;
  END IF;
  UPDATE public.solicitacoes_aprovacao s
     SET status = 'rejeitado',
         aprovado_por = NULL,   -- ninguém recusou; quem assinou segue em aprovacao_assinaturas
         motivo_rejeicao = CASE
           WHEN NOT NEW.valor > OLD.valor
             THEN CASE WHEN v_recebedor THEN 'O fornecedor' ELSE 'A categoria' END
                  || ' da conta mudou depois do pedido de aprovação: peça nova aprovação.'
           ELSE format('O valor passou de R$ %s para R$ %s depois do pedido de aprovação: peça nova aprovação.',
                       OLD.valor, NEW.valor)
         END
   WHERE s.conta_pagar_id = NEW.id
     AND s.status IN ('pendente', 'aprovado');
  RETURN NULL;
END
$function$
