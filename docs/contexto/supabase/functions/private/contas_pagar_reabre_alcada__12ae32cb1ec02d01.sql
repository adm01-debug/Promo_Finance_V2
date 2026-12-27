CREATE OR REPLACE FUNCTION private.contas_pagar_reabre_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.solicitacoes_aprovacao s
     SET status = 'rejeitado',
         aprovado_por = NULL,   -- ninguém recusou; quem assinou segue em aprovacao_assinaturas
         motivo_rejeicao = CASE
           WHEN NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id
             THEN 'O fornecedor da conta mudou depois do pedido de aprovação: peça nova aprovação.'
           ELSE format('O valor passou de R$ %s para R$ %s depois do pedido de aprovação: peça nova aprovação.',
                       OLD.valor, NEW.valor)
         END
   WHERE s.conta_pagar_id = NEW.id
     AND s.status IN ('pendente', 'aprovado');
  RETURN NULL;
END
$function$
