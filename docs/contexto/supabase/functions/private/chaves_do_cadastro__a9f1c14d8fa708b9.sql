CREATE OR REPLACE FUNCTION private.chaves_do_cadastro(f fornecedores)
 RETURNS SETOF text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT DISTINCT v.chave
    FROM (VALUES (private.chave_documento(f.cnpj)), (private.chave_documento(f.cnpj_cpf)),
                 ('nome:' || private.nome_normalizado(f.razao_social)),
                 ('nome:' || private.nome_normalizado(f.nome_fantasia)),
                 ('nome:' || private.nome_normalizado(f.nome))) v(chave)
   WHERE v.chave IS NOT NULL
$function$
