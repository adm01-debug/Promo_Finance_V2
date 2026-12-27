-- Conta duplicada: a recusa diz qual conta já existe.
--
-- A recusa por mesmo fornecedor, valor e documento no mês tentava gravar um alerta em uma
-- coluna que não existe, e a pessoa recebia o erro técnico. Esse alerta e o registro ao lado
-- dele nunca ficavam gravados: a própria recusa os desfazia. O registro passa a ser feito
-- pela função que já existe para isso, e uma falha nele não muda mais a mensagem da recusa.
--
-- As regras que decidem o que é duplicado não mudam. Só a conta sem fornecedor cadastrado
-- passa a receber a mesma explicação, em vez do nome do índice.

-- Só descreve conta da empresa do lançamento, e só para quem acessa essa empresa. Quem decide é
-- esta função, porque a recusa acontece antes da regra de acesso da tabela.
CREATE OR REPLACE FUNCTION private.descreve_conta_pagar(p_conta_pagar_id uuid, p_empresa_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT COALESCE((
  SELECT format('Já existe a conta "%s"%s, de R$ %s, com vencimento em %s (%s).',
           c.descricao,
           CASE WHEN COALESCE(c.numero_documento, '') <> '' THEN ', documento ' || c.numero_documento ELSE '' END,
           translate(to_char(c.valor, 'FM999,999,999,990.00'), ',.', '.,'),
           to_char(c.data_vencimento, 'DD/MM/YYYY'),
           CASE WHEN c.deleted_at IS NOT NULL THEN 'na lixeira' ELSE c.status END)
    FROM public.contas_pagar c
   WHERE c.id = p_conta_pagar_id
     AND c.empresa_id = p_empresa_id
     AND (auth.uid() IS NULL OR public.empresa_acessivel(c.empresa_id))
  ), 'Já existe uma conta com estes dados.')
$function$;
REVOKE ALL ON FUNCTION private.descreve_conta_pagar(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.validar_duplicidade_financeira()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
    v_conflito_id UUID;
    v_motivo TEXT;
    v_regra record;
    v_liberacao uuid;
    v_novo jsonb;
BEGIN
    IF NEW.idempotency_key IS NOT NULL THEN
        SELECT id INTO v_conflito_id FROM public.contas_pagar
        WHERE idempotency_key = NEW.idempotency_key
          AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        LIMIT 1;
        IF v_conflito_id IS NOT NULL THEN
            v_motivo := 'Este lançamento já foi enviado antes. ' || private.descreve_conta_pagar(v_conflito_id, NEW.empresa_id);
            PERFORM public.registrar_bloqueio_duplicidade_regra_remoto(
                NEW.empresa_id, to_jsonb(NEW), v_motivo,
                jsonb_build_object('conta_existente_id', v_conflito_id, 'origem', 'reenvio'),
                NEW.valor, NEW.numero_documento, NEW.fornecedor_id, NEW.data_vencimento);
            RAISE EXCEPTION 'DUPLICIDADE_DETECTADA: %', v_motivo;
        END IF;
    END IF;
    SELECT id INTO v_conflito_id FROM public.contas_pagar
    WHERE empresa_id = NEW.empresa_id
      AND fornecedor_id IS NOT NULL
      AND fornecedor_id = NEW.fornecedor_id
      AND valor = NEW.valor
      AND numero_documento = NEW.numero_documento
      AND date_trunc('month', data_vencimento) = date_trunc('month', NEW.data_vencimento)
      AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND status != 'cancelado'
    LIMIT 1;
    IF v_conflito_id IS NOT NULL THEN
        v_motivo := 'Mesmo fornecedor, valor e documento no mês. ' || private.descreve_conta_pagar(v_conflito_id, NEW.empresa_id);
        PERFORM public.registrar_bloqueio_duplicidade_regra_remoto(
            NEW.empresa_id, to_jsonb(NEW), v_motivo,
            jsonb_build_object('conta_existente_id', v_conflito_id, 'origem', 'mes'),
            NEW.valor, NEW.numero_documento, NEW.fornecedor_id, NEW.data_vencimento);
        RAISE EXCEPTION 'DUPLICIDADE_DETECTADA: %', v_motivo;
    END IF;
    IF TG_OP = 'INSERT' THEN
        SELECT * INTO v_regra FROM public.avaliar_regras_duplicidade_pagar(NEW);
        IF v_regra.o_conflito_id IS NOT NULL THEN
            v_novo := to_jsonb(NEW);
            SELECT b.id INTO v_liberacao
            FROM public.bloqueios_duplicidade b
            WHERE b.empresa_id = NEW.empresa_id
              AND b.tabela = 'contas_pagar'
              AND b.status = 'liberado'
              AND b.dados_tentativa->'fornecedor_id' IS NOT DISTINCT FROM v_novo->'fornecedor_id'
              AND b.dados_tentativa->'valor' IS NOT DISTINCT FROM v_novo->'valor'
              AND b.dados_tentativa->'numero_documento' IS NOT DISTINCT FROM v_novo->'numero_documento'
              AND b.dados_tentativa->'data_vencimento' IS NOT DISTINCT FROM v_novo->'data_vencimento'
            ORDER BY b.resolvido_em NULLS LAST, b.created_at
            LIMIT 1
            FOR UPDATE;
            IF v_liberacao IS NOT NULL THEN
                UPDATE public.bloqueios_duplicidade SET status = 'utilizado' WHERE id = v_liberacao;
            ELSE
                v_motivo := format('Regra de duplicidade acionada (campos: %s; janela: %s). ',
                    array_to_string(v_regra.o_campos, ', '),
                    COALESCE(v_regra.o_tempo_minutos::text || ' min', 'sem limite'))
                    || private.descreve_conta_pagar(v_regra.o_conflito_id, NEW.empresa_id);
                PERFORM public.registrar_bloqueio_duplicidade_regra_remoto(
                    NEW.empresa_id, v_novo, v_motivo,
                    jsonb_build_object('conta_existente_id', v_regra.o_conflito_id,
                                       'campos', to_jsonb(v_regra.o_campos),
                                       'origem', v_regra.o_origem),
                    NEW.valor, NEW.numero_documento, NEW.fornecedor_id, NEW.data_vencimento);
                RAISE EXCEPTION 'DUPLICIDADE_DETECTADA: %', v_motivo;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.registrar_bloqueio_duplicidade_pagar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_copia public.contas_pagar;
BEGIN
  IF NEW.numero_documento IS NULL OR (NEW.fornecedor_id IS NULL AND NEW.fornecedor_nome IS NULL) THEN
    RETURN NEW;
  END IF;

  -- Os mesmos dois índices únicos da tabela: por fornecedor e, sem cadastro, por nome.
  SELECT cp.* INTO v_copia
  FROM public.contas_pagar cp
  WHERE cp.empresa_id IS NOT DISTINCT FROM NEW.empresa_id
    AND (cp.fornecedor_id = NEW.fornecedor_id
         OR (cp.fornecedor_id IS NULL AND NEW.fornecedor_id IS NULL
             AND cp.fornecedor_nome = NEW.fornecedor_nome))
    AND cp.valor = NEW.valor
    AND cp.data_vencimento = NEW.data_vencimento
    AND cp.numero_documento = NEW.numero_documento
    AND cp.status <> 'cancelado'
    AND (TG_OP <> 'UPDATE' OR cp.id <> NEW.id)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  -- A gravação precisa SOBREVIVER ao abort do INSERT que ela acompanha: é feita por uma
  -- segunda conexão, que confirma sozinha antes da recusa. Sem ela configurada, a recusa
  -- continua valendo e continua explicada.
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'dblink') THEN
    BEGIN
      PERFORM public.registrar_bloqueio_duplicidade_pagar_remoto(
        NEW.empresa_id, to_jsonb(NEW), v_copia.id, NEW.fornecedor_id,
        NEW.valor, NEW.data_vencimento, NEW.numero_documento);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'falha ao registrar bloqueio de duplicidade: %', SQLERRM;
    END;
  END IF;

  RAISE sqlstate '23505' USING
    message = 'DUPLICIDADE_DETECTADA: ' || private.descreve_conta_pagar(v_copia.id, NEW.empresa_id),
    detail = format('Conta a pagar duplicada; já existe a conta %s.', v_copia.id),
    schema = 'public',
    table = 'contas_pagar',
    constraint = CASE WHEN NEW.fornecedor_id IS NOT NULL THEN 'idx_contas_pagar_prevent_duplicates'
                      ELSE 'idx_contas_pagar_name_prevent_duplicates' END;
END;
$function$;
