CREATE OR REPLACE FUNCTION private.fornecedor_do_singu_nao_se_edita()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.singu_empresa_id IS NOT NULL THEN
      RAISE EXCEPTION 'O vínculo com o Singu é feito ao escolher o fornecedor na lista' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.singu_empresa_id IS DISTINCT FROM OLD.singu_empresa_id THEN
    RAISE EXCEPTION 'O vínculo com o Singu é feito ao escolher o fornecedor na lista' USING ERRCODE = '42501';
  ELSIF OLD.singu_empresa_id IS NOT NULL
        -- Em banco montado do zero `nome` é calculado e chega vazio aqui.
        AND (NEW.razao_social, NEW.nome_fantasia, COALESCE(NEW.nome, OLD.nome), NEW.cnpj, NEW.cnpj_cpf)
            IS DISTINCT FROM (OLD.razao_social, OLD.nome_fantasia, OLD.nome, OLD.cnpj, OLD.cnpj_cpf) THEN
    RAISE EXCEPTION 'Nome e CNPJ deste fornecedor são do Singu: corrija lá' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
