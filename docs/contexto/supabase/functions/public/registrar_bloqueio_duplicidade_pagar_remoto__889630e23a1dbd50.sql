CREATE OR REPLACE FUNCTION public.registrar_bloqueio_duplicidade_pagar_remoto(p_empresa_id uuid, p_dados jsonb, p_conflito_id uuid, p_fornecedor_id uuid, p_valor numeric, p_vencimento date, p_documento text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_usuario uuid;
  v_cnpj text;
  v_conexao text := format('host=%s port=%s dbname=%s user=%s password=%s',
    COALESCE(host(inet_server_addr()), '127.0.0.1'),
    current_setting('supabase.dblink_port', true),
    current_database(),
    session_user,
    current_setting('supabase.dblink_password', true));
BEGIN
  v_usuario := CASE WHEN current_setting('request.jwt.claim.sub', true) ~ '^[0-9a-f-]{36}$'
                    THEN current_setting('request.jwt.claim.sub', true)::uuid END;
  IF current_setting('supabase.dblink_port', true) IS NULL THEN
    RAISE EXCEPTION 'supabase.dblink_port não configurado; auditoria de duplicidade desligada';
  END IF;

  IF p_fornecedor_id IS NOT NULL AND to_regclass('public.fornecedores') IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'fornecedores' AND column_name = 'cnpj') THEN
      EXECUTE 'SELECT cnpj FROM public.fornecedores WHERE id = $1' INTO v_cnpj USING p_fornecedor_id;
    END IF;
  END IF;

  PERFORM extensions.dblink_exec(v_conexao, format(
    $sql$
      INSERT INTO public.bloqueios_duplicidade
        (empresa_id, tabela, dados_tentativa, motivo_bloqueio, campos_conflitantes, usuario_id, cnpj_fornecedor)
      VALUES (%L::uuid, 'contas_pagar', %L::jsonb,
        'Lançamento idêntico ao já existente (mesma empresa, fornecedor, valor, vencimento e documento).',
        jsonb_build_object('conta_existente_id', %L::uuid, 'fornecedor_id', %L::uuid,
          'valor', %L, 'data_vencimento', %L, 'numero_documento', %L),
        CASE WHEN %L::text IS NULL THEN NULL ELSE %L::text::uuid END,
        %L::text)
    $sql$,
    p_empresa_id, p_dados::text, p_conflito_id, p_fornecedor_id,
    p_valor, p_vencimento, p_documento,
    v_usuario::text, v_usuario::text, v_cnpj));
END;
$function$
