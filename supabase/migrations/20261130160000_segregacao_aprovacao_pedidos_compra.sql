-- GAPS "3. Estoque" (auditoria 2026-11-20): Ordem de Compra tem badge
-- pendente_aprovacao/aprovado e botões Aprovar/Cancelar
-- (PedidoCompraDetailDialog.tsx), mas a policy de UPDATE
-- (pedidos_compra_financeiro_update) dá o mesmo papel (admin/financeiro) pra
-- criar E aprovar — quem cria o pedido pode aprovar o próprio pedido, sem
-- segregação de funções nenhuma.
--
-- Fix: trigger trava a transição para 'aprovado' quando quem está
-- aprovando é o mesmo user_id que criou o pedido, e grava aprovado_por/
-- aprovado_em de forma tamper-proof (ignora o que o cliente mandar nessas
-- colunas, sempre usa auth.uid()/now()).

ALTER TABLE public.pedidos_compra
  ADD COLUMN IF NOT EXISTS aprovado_por uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS aprovado_em timestamptz,
  ADD COLUMN IF NOT EXISTS motivo_rejeicao text;

CREATE OR REPLACE FUNCTION public.fn_valida_aprovacao_pedido_compra()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NEW.status = 'aprovado' AND OLD.status IS DISTINCT FROM 'aprovado' THEN
    IF NEW.user_id = auth.uid() THEN
      RAISE EXCEPTION 'Quem solicitou o pedido não pode aprovar o próprio pedido (segregação de funções).';
    END IF;
    NEW.aprovado_por := auth.uid();
    NEW.aprovado_em := now();
  END IF;

  IF NEW.status = 'cancelado' AND OLD.status IS DISTINCT FROM 'cancelado' THEN
    NEW.aprovado_por := NULL;
    NEW.aprovado_em := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_valida_aprovacao_pedido_compra ON public.pedidos_compra;
CREATE TRIGGER trg_valida_aprovacao_pedido_compra
  BEFORE UPDATE ON public.pedidos_compra
  FOR EACH ROW EXECUTE FUNCTION public.fn_valida_aprovacao_pedido_compra();
