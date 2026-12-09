CREATE OR REPLACE FUNCTION public.registrar_bloqueio_duplicidade_regra_remoto(p_empresa_id uuid, p_dados jsonb, p_motivo text, p_campos jsonb, p_valor numeric, p_documento text, p_fornecedor_id uuid, p_vencimento date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_usuario uuid;
  v_cnpj text;
  v_nome text;
  v_conexao text;
BEGIN
  IF current_setting('supabase.dblink_port', true) IS NULL THEN
    RAISE WARNING 'supabase.dblink_port não configurado; o bloqueio por regra de duplicidade vale, mas não foi auditado em bloqueios_duplicidade';
    RETURN;
  END IF;
  v_usuario := CASE WHEN current_setting('request.jwt.claim.sub', true) ~ '^[0-9a-f-]{36}$'
                    THEN current_setting('request.jwt.claim.sub', true)::uuid END;
  IF p_fornecedor_id IS NOT NULL THEN
    SELECT COALESCE(to_jsonb(f)->>'cnpj', to_jsonb(f)->>'cnpj_cpf'),
           COALESCE(to_jsonb(f)->>'nome_fantasia', to_jsonb(f)->>'razao_social', to_jsonb(f)->>'nome')
      INTO v_cnpj, v_nome
    FROM public.fornecedores f WHERE f.id = p_fornecedor_id;
  END IF;
  v_conexao := format('host=%s port=%s dbname=%s user=%s password=%s',
    COALESCE(host(inet_server_addr()), '127.0.0.1'),
    current_setting('supabase.dblink_port', true),
    current_database(),
    session_user,
    current_setting('supabase.dblink_password', true));
  BEGIN
    PERFORM extensions.dblink_exec(v_conexao, format(
      $sql$
        INSERT INTO public.bloqueios_duplicidade
          (empresa_id, tabela, dados_tentativa, motivo_bloqueio, campos_conflitantes, match_type,
           nivel_criticidade, valor_bloqueado, numero_documento, fornecedor_nome, cnpj_fornecedor,
           mes_vencimento, usuario_id, status)
        VALUES (%L::uuid, 'contas_pagar', %L::jsonb, %L, %L::jsonb, 'regra_duplicidade',
                'medio', %L::numeric, %L, %L, %L, %L,
                CASE WHEN %L::text IS NULL THEN NULL ELSE %L::text::uuid END, 'ativo')
      $sql$,
      p_empresa_id, p_dados::text, p_motivo, p_campos::text, p_valor, p_documento, v_nome, v_cnpj,
      CASE WHEN p_vencimento IS NULL THEN NULL ELSE to_char(p_vencimento, 'MM/YYYY') END,
      v_usuario::text, v_usuario::text));
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'falha ao auditar bloqueio por regra de duplicidade: %', SQLERRM;
  END;
END;
$function$
