-- Assinatura dupla quando a Diretora Financeira está ausente (E016; decisão do dono de 27/12/2026).
--
-- Titular ausente = férias que vêm do Departamento Pessoal ou ausência que ela mesma marcou.
-- Nessa hora, dois substitutos assinam juntos o que é da alçada dela. Um só não libera. Quem
-- pediu ou lançou o pagamento não assina. A titular, se voltar, assina sozinha.

-- 1. O papel e a ausência ---------------------------------------------------------------------------
ALTER TABLE public.papeis_alcada_pagamento DROP CONSTRAINT IF EXISTS papeis_alcada_pagamento_papel_check;
ALTER TABLE public.papeis_alcada_pagamento ADD CONSTRAINT papeis_alcada_pagamento_papel_check
  CHECK (papel IN ('analista_financeiro', 'diretora_financeira', 'substituto_diretora'));

CREATE TABLE IF NOT EXISTS public.ausencias_alcada (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  inicio date NOT NULL,
  fim date NOT NULL,
  motivo text,
  marcada_em timestamptz NOT NULL DEFAULT now(),
  encerrada_em timestamptz,
  CHECK (fim >= inicio)
);
COMMENT ON TABLE public.ausencias_alcada IS 'Ausência que a própria titular da alçada marcou. As férias vêm do Departamento Pessoal (tarefa_ferias).';
CREATE INDEX IF NOT EXISTS ausencias_alcada_abertas ON public.ausencias_alcada (user_id, inicio, fim) WHERE encerrada_em IS NULL;
ALTER TABLE public.ausencias_alcada ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ausencias_alcada FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.ausencias_alcada TO authenticated, service_role;
DROP POLICY IF EXISTS ausencias_alcada_ler ON public.ausencias_alcada;
CREATE POLICY ausencias_alcada_ler ON public.ausencias_alcada FOR SELECT TO authenticated
  USING (public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[]));

ALTER TABLE public.aprovacao_assinaturas
  ADD COLUMN IF NOT EXISTS como text CHECK (como IN ('titular', 'substituto')),
  ADD COLUMN IF NOT EXISTS titular_ausente jsonb;
COMMENT ON COLUMN public.aprovacao_assinaturas.como IS 'titular = tinha alçada para o valor; substituto = assinou com a titular ausente.';

CREATE OR REPLACE FUNCTION private.e_substituto(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p
                  WHERE p.user_id = p_user_id AND p.ativo AND p.papel = 'substituto_diretora')
$function$;

-- Quem está ausente hoje e até quando. Nulo = há titular em serviço, ou não há titular nenhuma.
CREATE OR REPLACE FUNCTION private.titular_ausente(p_dia date DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH hoje AS (SELECT COALESCE(p_dia, (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS dia),
  titulares AS (
    SELECT p.user_id, (
      SELECT jsonb_build_object('user_id', p.user_id, 'nome', (SELECT COALESCE(x.full_name, x.email) FROM public.profiles x WHERE x.id = p.user_id),
                                'origem', y.origem, 'ate', y.fim)
        FROM (
          SELECT 'ferias' AS origem, f.fim FROM public.tarefa_ferias f
            JOIN public.acesso_usuario u ON f.colaborador_id IN (u.colaborador_id, u.dp_colaborador_id)
           WHERE p.user_id IN (u.auth_user_id, u.user_id) AND f.situacao = 'marcada' AND h.dia BETWEEN f.inicio AND f.fim
          UNION ALL
          SELECT 'marcada', a.fim FROM public.ausencias_alcada a
           WHERE a.user_id = p.user_id AND a.encerrada_em IS NULL AND h.dia BETWEEN a.inicio AND a.fim
        ) y ORDER BY y.fim DESC LIMIT 1) AS ausencia
      FROM public.papeis_alcada_pagamento p, hoje h
     WHERE p.papel = 'diretora_financeira' AND p.ativo
  )
  SELECT CASE WHEN count(*) > 0 AND bool_and(t.ausencia IS NOT NULL) THEN jsonb_agg(t.ausencia ORDER BY t.user_id) END
    FROM titulares t
$function$;

CREATE OR REPLACE FUNCTION private.substituto_vale(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT private.e_substituto(p_user_id) AND private.titular_ausente() IS NOT NULL
$function$;
REVOKE ALL ON FUNCTION private.e_substituto(uuid), private.titular_ausente(date) FROM PUBLIC, anon, authenticated;
-- A aprovação roda com o papel de quem aprova; por isso esta responde a quem está logado.
REVOKE ALL ON FUNCTION private.substituto_vale(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.substituto_vale(uuid) TO authenticated;

-- 2. A própria titular marca e encerra a ausência ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.marcar_ausencia_alcada(p_inicio date, p_fim date, p_motivo text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p
                                   WHERE p.user_id = v_uid AND p.ativo AND p.papel = 'diretora_financeira') THEN
    RAISE EXCEPTION 'Só a Diretora Financeira marca a própria ausência' USING ERRCODE = '42501';
  END IF;
  IF p_inicio IS NULL OR p_fim IS NULL OR p_fim < p_inicio OR p_inicio < (now() AT TIME ZONE 'America/Sao_Paulo')::date
     OR p_fim > p_inicio + 90 THEN
    RAISE EXCEPTION 'Período inválido: de hoje em diante, até 90 dias' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('ausencia_alcada:' || v_uid, 0));
  IF EXISTS (SELECT 1 FROM public.ausencias_alcada a
              WHERE a.user_id = v_uid AND a.encerrada_em IS NULL AND a.inicio <= p_fim AND a.fim >= p_inicio) THEN
    RAISE EXCEPTION 'Já existe uma ausência marcada nesse período' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.ausencias_alcada (user_id, inicio, fim, motivo)
  VALUES (v_uid, p_inicio, p_fim, NULLIF(btrim(p_motivo), '')) RETURNING id INTO v_id;
  RETURN v_id;
END
$function$;

CREATE OR REPLACE FUNCTION public.encerrar_ausencia_alcada(p_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  UPDATE public.ausencias_alcada SET encerrada_em = now()
   WHERE id = p_id AND user_id = auth.uid() AND encerrada_em IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ausência não encontrada' USING ERRCODE = '42501';
  END IF;
END
$function$;
REVOKE ALL ON FUNCTION public.marcar_ausencia_alcada(date, date, text), public.encerrar_ausencia_alcada(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.marcar_ausencia_alcada(date, date, text), public.encerrar_ausencia_alcada(uuid) TO authenticated;

-- 3. A assinatura guarda em que condição foi dada -----------------------------------------------------
CREATE OR REPLACE FUNCTION private.assinatura_grava_valor_visto()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  -- Sempre do banco: o que vier de quem insere é ignorado.
  NEW.valor_assinado := NULL;
  NEW.fornecedor_assinado := NULL;
  SELECT c.valor, c.fornecedor_id INTO NEW.valor_assinado, NEW.fornecedor_assinado
    FROM public.solicitacoes_aprovacao s
    JOIN public.contas_pagar c ON c.id = s.conta_pagar_id
   WHERE s.id = NEW.solicitacao_id;
  -- Em que condição a pessoa assinou, e quem estava ausente. Também só do banco.
  NEW.como := NULL;
  NEW.titular_ausente := NULL;
  SELECT CASE WHEN private.aprovador_na_alcada(NEW.user_id, private.valor_para_alcada(s.conta_pagar_id, NEW.valor_assinado)) THEN 'titular'
              WHEN private.substituto_vale(NEW.user_id) THEN 'substituto' END
    INTO NEW.como FROM public.solicitacoes_aprovacao s WHERE s.id = NEW.solicitacao_id AND s.conta_pagar_id IS NOT NULL;
  IF NEW.como = 'substituto' THEN
    NEW.titular_ausente := private.titular_ausente();
  END IF;
  RETURN NEW;
END
$function$;

-- 4. Aprovar: titular sozinha, ou os dois substitutos juntos ------------------------------------------
CREATE OR REPLACE FUNCTION public.aprovar_solicitacao_pagamento(p_solicitacao_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_conta_pagar_id uuid;
  v_empresa_id uuid;
  v_solicitante_id uuid;
  v_fornecedor_id uuid;
  v_categoria_id uuid;
  v_valor numeric;
  v_lancador_id uuid;
  v_valor_alcada numeric;
  v_fornecedor text;
  v_linhas integer;
  v_assinaturas integer;
  v_quorum integer;
  v_substituto boolean := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  -- FOR UPDATE serializa aprovações concorrentes da mesma solicitação.
  SELECT s.conta_pagar_id, cp.empresa_id, s.user_id, cp.fornecedor_id, cp.categoria_id, cp.valor, cp.user_id
    INTO v_conta_pagar_id, v_empresa_id, v_solicitante_id, v_fornecedor_id, v_categoria_id, v_valor, v_lancador_id
  FROM public.solicitacoes_aprovacao s
  LEFT JOIN public.contas_pagar cp ON cp.id = s.conta_pagar_id
  WHERE s.id = p_solicitacao_id
    AND s.status = 'pendente'
  FOR UPDATE OF s;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'solicitacao_nao_pendente' USING ERRCODE = 'P0002';
  END IF;

  IF v_conta_pagar_id IS NULL THEN
    RAISE EXCEPTION 'solicitacao_sem_conta_pagar' USING ERRCODE = '22023';
  END IF;

  -- Segregação de função: quem solicitou ou lançou a conta nunca a aprova.
  IF v_uid = v_solicitante_id OR v_uid = v_lancador_id THEN
    RAISE EXCEPTION 'autoaprovacao_nao_permitida' USING ERRCODE = '42501';
  END IF;

  -- Alçada por papel (A9 / DD-43): até o limite aprova o analista financeiro;
  -- acima, só a Diretora Financeira, sem teto. O valor que conta é o maior entre
  -- a conta, o total da ordem de compra e a soma do dia para quem recebe.
  v_valor_alcada := private.valor_para_alcada(v_conta_pagar_id, v_valor);
  -- Sem fornecedor cadastrado, a faixa é a mesma. A tarifa só dispensa aprovação até o limite.
  IF (NOT private.dispensa_aprovacao(v_conta_pagar_id, v_fornecedor_id, v_categoria_id)
      OR v_valor_alcada > private.alcada_limite_analista())
     AND NOT private.aprovador_na_alcada(v_uid, v_valor_alcada) THEN
    -- Titular ausente: valem os dois substitutos, juntos.
    v_substituto := private.substituto_vale(v_uid);
    IF NOT v_substituto THEN
    RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
      DETAIL = format(
        'Pagamento de R$ %s (R$ %s na alçada, com a ordem de compra e a soma do dia): até R$ %s aprova o analista financeiro; acima, só a Diretora Financeira.',
        v_valor, v_valor_alcada, private.alcada_limite_analista()
      );
    END IF;
  END IF;

  v_quorum := private.quorum_aprovacao(v_empresa_id, v_valor);
  IF v_substituto THEN
    v_quorum := GREATEST(v_quorum, 2);
    IF EXISTS (SELECT 1 FROM public.aprovacao_assinaturas a WHERE a.solicitacao_id = p_solicitacao_id AND a.user_id = v_uid) THEN
      RAISE EXCEPTION 'ja_assinou' USING ERRCODE = '22023',
        DETAIL = 'Você já assinou este pagamento. Falta a assinatura da outra pessoa.';
    END IF;
  END IF;

  INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id)
  VALUES (p_solicitacao_id, v_uid)
  ON CONFLICT (solicitacao_id, user_id) DO NOTHING;

  SELECT COUNT(DISTINCT user_id)::int
    INTO v_assinaturas
  FROM public.aprovacao_assinaturas
  WHERE solicitacao_id = p_solicitacao_id
    AND (NOT v_substituto OR como IS NOT NULL);

  IF v_assinaturas < v_quorum THEN
    RETURN jsonb_build_object(
      'solicitacao_id', p_solicitacao_id,
      'status', 'pendente',
      'assinaturas', v_assinaturas,
      'quorum', v_quorum
    );
  END IF;

  PERFORM set_config('app.aprovacao_rpc', 'on', true);

  UPDATE public.contas_pagar
     SET aprovado_por = v_uid,
         updated_at = now()
   WHERE id = v_conta_pagar_id
  RETURNING fornecedor_nome INTO v_fornecedor;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  PERFORM set_config('app.aprovacao_rpc', 'off', true);
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;

  UPDATE public.solicitacoes_aprovacao
     SET status = 'aprovado',
         aprovado_por = v_uid,
         aprovado_em = now()
   WHERE id = p_solicitacao_id;

  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF v_linhas <> 1 THEN
    RAISE EXCEPTION 'solicitacao_inacessivel' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'solicitacao_id', p_solicitacao_id,
    'conta_pagar_id', v_conta_pagar_id,
    'fornecedor_nome', v_fornecedor,
    'status', 'aprovado',
    'aprovado_por', v_uid,
    'assinaturas', v_assinaturas,
    'quorum', v_quorum
  );
END
$function$;

-- 5. O pagamento confere de novo ------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.pagamento_na_alcada(p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL::date)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH validas AS (
    SELECT a.user_id, a.como
      FROM (
        SELECT s.id, s.status, s.user_id, s.solicitado_por
          FROM public.solicitacoes_aprovacao s
         WHERE s.conta_pagar_id = p_conta_pagar_id
         ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC
         LIMIT 1
      ) ult
      JOIN public.aprovacao_assinaturas a ON a.solicitacao_id = ult.id
      JOIN public.contas_pagar c ON c.id = p_conta_pagar_id
     WHERE ult.status = 'aprovado'
       AND a.user_id IS DISTINCT FROM ult.user_id
       AND a.user_id IS DISTINCT FROM ult.solicitado_por
       AND a.user_id IS DISTINCT FROM c.user_id
       AND p_valor <= COALESCE(a.valor_assinado, 0) + 0.01   -- tolerância da conciliação
       AND a.fornecedor_assinado IS NOT DISTINCT FROM c.fornecedor_id
  )
  SELECT EXISTS (
           SELECT 1 FROM validas v
            WHERE private.aprovador_na_alcada(v.user_id, private.valor_para_alcada(p_conta_pagar_id, p_valor, p_dia)))
      -- Dupla: os dois assinaram com a titular ausente e continuam sendo os substitutos.
      OR (SELECT count(DISTINCT v.user_id) >= 2 FROM validas v
           WHERE v.como = 'substituto' AND private.e_substituto(v.user_id))
$function$;

-- 6. O que a tela mostra ---------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.situacao_aprovacao_conta(p_conta_pagar_id uuid, p_dia date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_conta public.contas_pagar%ROWTYPE;
  v_na_alcada numeric;
  v_exige boolean;
  v_ausente jsonb := private.titular_ausente();
  s public.solicitacoes_aprovacao%ROWTYPE;
BEGIN
  SELECT * INTO v_conta FROM public.contas_pagar WHERE id = p_conta_pagar_id;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_conta.empresa_id) THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;
  v_na_alcada := private.valor_para_alcada(v_conta.id, v_conta.valor, p_dia);
  v_exige := NOT private.dispensa_aprovacao(v_conta.id, v_conta.fornecedor_id, v_conta.categoria_id)
          OR v_na_alcada > private.alcada_limite_analista();
  SELECT * INTO s FROM public.solicitacoes_aprovacao x WHERE x.conta_pagar_id = v_conta.id
   ORDER BY x.solicitado_em DESC, x.created_at DESC, x.id DESC LIMIT 1;
  RETURN jsonb_build_object(
    'exige', v_exige,
    'liberada', CASE WHEN v_exige THEN private.pagamento_na_alcada(v_conta.id, v_conta.valor, p_dia) END,
    'valor_na_alcada', v_na_alcada,
    'limite_analista', private.alcada_limite_analista(),
    'cadastro', private.situacao_do_cadastro(v_conta.id, v_conta.fornecedor_id, v_conta.categoria_id),
    'titular_ausente', v_ausente,
    -- Acima do limite e com a titular ausente, quem pediu ou lançou não pode ser um dos dois.
    'dupla_impedida', v_ausente IS NOT NULL AND v_na_alcada > private.alcada_limite_analista()
      AND (private.e_substituto(COALESCE(s.user_id, auth.uid())) OR private.e_substituto(v_conta.user_id)),
    'eu_sou_substituto', private.e_substituto(auth.uid()),
    'assinaturas', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('nome', COALESCE(p.full_name, p.email), 'em', a.assinado_em, 'como', a.como, 'eu', a.user_id = auth.uid()) ORDER BY a.assinado_em)
        FROM public.aprovacao_assinaturas a LEFT JOIN public.profiles p ON p.id = a.user_id
       WHERE a.solicitacao_id = s.id), '[]'::jsonb));
END
$function$;
