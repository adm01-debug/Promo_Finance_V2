CREATE OR REPLACE FUNCTION private.singu_empresa(p_evento_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  e public.evento_inbox%ROWTYPE;
  v_id uuid;
  v_versao bigint;
  v_removida boolean;
  v_nome text;
  v_cnpj text;
  v_papeis integer := 0;
  v_ligados integer := 0;
  v_conflitos integer := 0;
  r record;
BEGIN
  SELECT * INTO e FROM public.evento_inbox x WHERE x.evento_id = p_evento_id;
  v_id := private.uuid_ou_nulo(e.ids ->> 'singu_empresa_id');
  v_versao := private.numero_ou_zero(e.dados ->> 'versao_registro')::bigint;
  IF v_id IS NULL OR v_versao IS NULL THEN
    RAISE EXCEPTION '% sem singu_empresa_id ou versao_registro', e.tipo;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('singu_empresa:' || v_id, 0));
  -- Chegou fora de ordem: a versão mais nova já está na caixa de entrada.
  IF EXISTS (SELECT 1 FROM public.evento_inbox i
              WHERE i.tipo IN ('empresa.criada', 'empresa.atualizada') AND i.ids ->> 'singu_empresa_id' = e.ids ->> 'singu_empresa_id'
                AND i.evento_id <> e.evento_id AND i.origem = e.origem
                AND private.numero_ou_zero(i.dados ->> 'versao_registro') > v_versao)
     OR EXISTS (SELECT 1 FROM public.espelho_empresas x
                 WHERE x.source = 'singu.companies' AND x.source_id = v_id AND x.empresa_id IS NULL AND x.versao_registro > v_versao) THEN
    RETURN jsonb_build_object('ignorada', 'versao_antiga');
  END IF;

  v_removida := NULLIF(e.dados ->> 'removida_em', '') IS NOT NULL;
  v_nome := COALESCE(NULLIF(btrim(e.dados ->> 'razao_social'), ''), NULLIF(btrim(e.dados ->> 'nome_fantasia'), ''), NULLIF(btrim(e.dados ->> 'nome_crm'), ''));
  IF v_nome IS NULL THEN
    RAISE EXCEPTION '% sem nome da empresa', e.tipo;
  END IF;
  v_cnpj := private.documento_normalizado(e.dados ->> 'cnpj');

  FOR r IN SELECT * FROM (VALUES ('cliente', e.dados ->> 'e_cliente'), ('fornecedor', e.dados ->> 'e_fornecedor'),
                                 ('transportadora', e.dados ->> 'e_transportadora')) v(papel, tem) LOOP
    -- Papel que a empresa não tem só interessa se um dia teve: a linha fica inativa.
    IF COALESCE(r.tem, 'false') = 'true' AND NOT v_removida THEN
      INSERT INTO public.espelho_empresas (empresa_id, source, source_id, papel, nome, cnpj_cpf, ativo, versao_registro, synced_at, dados_fonte)
      VALUES (NULL, 'singu.companies', v_id, r.papel, v_nome, v_cnpj, true, v_versao, now(),
              jsonb_strip_nulls(jsonb_build_object('nome_fantasia', e.dados ->> 'nome_fantasia', 'nome_crm', e.dados ->> 'nome_crm',
                'status', e.dados ->> 'status', 'situacao_rf', e.dados ->> 'situacao_rf', 'grupo_economico', e.dados ->> 'grupo_economico')))
      ON CONFLICT (source, source_id, papel) WHERE empresa_id IS NULL
      DO UPDATE SET nome = excluded.nome, cnpj_cpf = excluded.cnpj_cpf, ativo = true, versao_registro = excluded.versao_registro,
                    synced_at = excluded.synced_at, dados_fonte = excluded.dados_fonte;
      v_papeis := v_papeis + 1;
    ELSE
      UPDATE public.espelho_empresas x SET ativo = false, nome = v_nome, cnpj_cpf = v_cnpj, versao_registro = v_versao, synced_at = now()
       WHERE x.source = 'singu.companies' AND x.source_id = v_id AND x.papel = r.papel AND x.empresa_id IS NULL;
    END IF;
  END LOOP;

  -- Fornecedor já ligado acompanha o cadastro. CNPJ que outro fornecedor da mesma empresa usa
  -- não é trocado: fica para a pessoa resolver o cadastro repetido.
  FOR r IN SELECT f.id, f.empresa_id, f.cnpj FROM public.fornecedores f WHERE f.singu_empresa_id = v_id FOR UPDATE LOOP
    IF v_cnpj IS NOT NULL AND EXISTS (SELECT 1 FROM public.fornecedores o
        WHERE o.id <> r.id AND o.empresa_id IS NOT DISTINCT FROM r.empresa_id
          AND private.chave_documento(o.cnpj) = private.chave_documento(v_cnpj)) THEN
      v_conflitos := v_conflitos + 1;
    ELSE
      UPDATE public.fornecedores SET cnpj = COALESCE(v_cnpj, cnpj) WHERE id = r.id AND cnpj IS DISTINCT FROM COALESCE(v_cnpj, cnpj);
    END IF;
    UPDATE public.fornecedores
       SET razao_social = v_nome, nome_fantasia = COALESCE(NULLIF(btrim(e.dados ->> 'nome_fantasia'), ''), nome_fantasia),
           ativo = CASE WHEN v_removida THEN false ELSE ativo END
     WHERE id = r.id;
    v_ligados := v_ligados + 1;
  END LOOP;
  RETURN jsonb_build_object('papeis', v_papeis, 'fornecedores', v_ligados, 'cnpj_em_conflito', v_conflitos, 'removida', v_removida);
END
$function$
