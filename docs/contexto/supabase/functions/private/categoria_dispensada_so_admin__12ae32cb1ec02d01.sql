CREATE OR REPLACE FUNCTION private.categoria_dispensada_so_admin()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF private.sessao_da_api()
     AND (private.categoria_dispensada(OLD.id) OR private.exigencia_fornecedor_ligada('sem_aprovacao', OLD.id))
     AND (NEW.nome, NEW.tipo, NEW.empresa_id) IS DISTINCT FROM (OLD.nome, OLD.tipo, OLD.empresa_id)
     AND NOT COALESCE(public.has_role(auth.uid(), 'admin'), false) THEN
    RAISE EXCEPTION 'Só o administrador muda categoria dispensada de fornecedor' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
