-- Assinatura dupla na ausência de quem aprova sozinho, e quem pede não paga (E016).
--
-- Decisões do dono, 27/12/2026. Titular ausente = férias que vêm do Departamento Pessoal, ou ausência
-- que a própria pessoa marcou. Nessa hora, dois substitutos assinam juntos o que é da alçada dela. Um
-- só não libera. Quem pediu ou lançou não assina; se era um dos dois, entra a reserva. O titular que
-- estiver em serviço continua assinando sozinho.

-- 1. Papéis e ausência ------------------------------------------------------------------------------
ALTER TABLE public.papeis_alcada_pagamento DROP CONSTRAINT IF EXISTS papeis_alcada_pagamento_papel_check;
ALTER TABLE public.papeis_alcada_pagamento ADD CONSTRAINT papeis_alcada_pagamento_papel_check
  CHECK (papel IN ('analista_financeiro', 'diretora_financeira', 'substituto_diretora', 'substituto_reserva'));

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
COMMENT ON TABLE public.ausencias_alcada IS 'Ausência que a própria pessoa da alçada marcou. As férias vêm do Departamento Pessoal (tarefa_ferias).';
CREATE INDEX IF NOT EXISTS ausencias_alcada_pessoa ON public.ausencias_alcada (user_id, inicio, fim);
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

-- A pessoa está fora neste dia? Diz por quê e até quando; nulo = em serviço.
CREATE OR REPLACE FUNCTION private.ausencia_de(p_user_id uuid, p_dia date DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH hoje AS (SELECT COALESCE(p_dia, (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS dia)
  SELECT jsonb_build_object('user_id', p_user_id, 'origem', y.origem, 'ate', y.fim,
                            'nome', (SELECT COALESCE(x.full_name, x.email) FROM public.profiles x WHERE x.id = p_user_id))
    FROM hoje h, LATERAL (
      SELECT 'ferias' AS origem, f.fim FROM public.tarefa_ferias f
        JOIN public.acesso_usuario u ON f.colaborador_id IN (u.colaborador_id, u.dp_colaborador_id)
       WHERE p_user_id IN (u.auth_user_id, u.user_id) AND f.situacao = 'marcada' AND h.dia BETWEEN f.inicio AND f.fim
      UNION ALL
      SELECT 'marcada', a.fim FROM public.ausencias_alcada a
       WHERE a.user_id = p_user_id AND a.encerrada_em IS NULL AND h.dia BETWEEN a.inicio AND a.fim
    ) y ORDER BY y.fim DESC LIMIT 1
$function$;

-- Quem aprova sozinho e está fora hoje. Nulo = todos em serviço, ou ninguém com esse papel.
CREATE OR REPLACE FUNCTION private.titular_ausente(p_dia date DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT jsonb_agg(a ORDER BY a ->> 'nome')
    FROM (SELECT private.ausencia_de(p.user_id, p_dia) AS a FROM public.papeis_alcada_pagamento p
           WHERE p.papel = 'diretora_financeira' AND p.ativo) x
   WHERE a IS NOT NULL
$function$;

-- Quem lançou a conta ou pediu a aprovação dela.
CREATE OR REPLACE FUNCTION private.pediu_a_conta(p_conta_pagar_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p_user_id IS NOT NULL
     AND (EXISTS (SELECT 1 FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id AND c.user_id = p_user_id)
       OR EXISTS (SELECT 1 FROM public.solicitacoes_aprovacao s
                   WHERE s.conta_pagar_id = p_conta_pagar_id AND s.status IN ('pendente', 'aprovado')
                     AND p_user_id IN (s.user_id, s.solicitado_por)))
$function$;

-- Parâmetro. Muda só por migration conferida, como o limite do analista: não há tela que desligue.
CREATE OR REPLACE FUNCTION private.quem_pede_nao_paga()
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$ SELECT true $function$;

CREATE OR REPLACE FUNCTION private.pediu_e_quer_pagar(p_conta_pagar_id uuid, p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT private.quem_pede_nao_paga() AND private.pediu_a_conta(p_conta_pagar_id, p_user_id)
$function$;

-- Quem pode assinar em dupla esta conta: os dois substitutos que estiverem livres; faltando um, a
-- reserva. Livre = não pediu, não lançou e não está fora. Vazio enquanto não houver titular ausente.
CREATE OR REPLACE FUNCTION private.substitutos_da_conta(p_conta_pagar_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH livres AS (
    SELECT p.user_id, bool_or(p.papel = 'substituto_diretora') AS principal
      FROM public.papeis_alcada_pagamento p
     WHERE p.ativo AND p.papel IN ('substituto_diretora', 'substituto_reserva')
       AND private.ausencia_de(p.user_id) IS NULL AND NOT private.pediu_a_conta(p_conta_pagar_id, p.user_id)
     GROUP BY p.user_id
  )
  SELECT l.user_id FROM livres l
   WHERE private.titular_ausente() IS NOT NULL
     AND (l.principal OR (SELECT count(*) FROM livres x WHERE x.principal) < 2)
$function$;

CREATE OR REPLACE FUNCTION private.substituto_vale(p_user_id uuid, p_conta_pagar_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM private.substitutos_da_conta(p_conta_pagar_id) x(id) WHERE x.id = p_user_id)
$function$;
-- Quantas pessoas já assinaram. Na dupla, só conta quem assinou como substituto.
CREATE OR REPLACE FUNCTION private.conta_assinaturas(p_solicitacao_id uuid, p_dupla boolean)
RETURNS integer
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT count(DISTINCT a.user_id)::int FROM public.aprovacao_assinaturas a
   WHERE a.solicitacao_id = p_solicitacao_id AND (NOT p_dupla OR a.como = 'substituto')
$function$;
REVOKE ALL ON FUNCTION private.ausencia_de(uuid, date), private.titular_ausente(date), private.pediu_a_conta(uuid, uuid),
  private.quem_pede_nao_paga(), private.pediu_e_quer_pagar(uuid, uuid), private.substitutos_da_conta(uuid)
  FROM PUBLIC, anon, authenticated;
-- A aprovação roda com o papel de quem aprova; por isso estas respondem a quem está logado.
REVOKE ALL ON FUNCTION private.substituto_vale(uuid, uuid), private.conta_assinaturas(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.substituto_vale(uuid, uuid), private.conta_assinaturas(uuid, boolean) TO authenticated;

-- Avisos, para quem tem estes papéis na alçada.
CREATE OR REPLACE FUNCTION private.avisa_alcada(p_quem uuid[], p_titulo text, p_mensagem text, p_conta_pagar_id uuid DEFAULT NULL)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  INSERT INTO public.alertas (user_id, empresa_id, tipo, titulo, mensagem, prioridade, entidade_id, entidade_tipo, acao_url)
  SELECT q.id, (SELECT c.empresa_id FROM public.contas_pagar c WHERE c.id = p_conta_pagar_id), 'alcada', p_titulo, p_mensagem, 'alta',
         p_conta_pagar_id, CASE WHEN p_conta_pagar_id IS NOT NULL THEN 'conta_pagar' END,
         CASE WHEN p_conta_pagar_id IS NOT NULL THEN '/aprovacoes' ELSE '/admin/alcada-pagamento' END
    FROM (SELECT DISTINCT x AS id FROM unnest(p_quem) x WHERE x IS NOT NULL) q
$function$;

-- Quem aprova sozinho vai estar fora: todos da alçada ficam sabendo.
CREATE OR REPLACE FUNCTION private.avisa_ausencia(p_user_id uuid, p_inicio date, p_fim date)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT private.avisa_alcada(
           ARRAY(SELECT p.user_id FROM public.papeis_alcada_pagamento p WHERE p.ativo AND p.user_id <> p_user_id),
           format('%s fora de %s a %s', COALESCE((SELECT COALESCE(x.full_name, x.email) FROM public.profiles x WHERE x.id = p_user_id), 'Quem aprova'),
                  to_char(p_inicio, 'DD/MM'), to_char(p_fim, 'DD/MM/YYYY')),
           'Nesses dias, dois substitutos também podem liberar juntos os pagamentos acima do limite.')
   WHERE EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p WHERE p.user_id = p_user_id AND p.ativo AND p.papel = 'diretora_financeira')
$function$;

CREATE OR REPLACE FUNCTION private.ferias_avisa_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF NEW.situacao = 'marcada' AND NEW.fim >= CURRENT_DATE
     AND (TG_OP = 'INSERT' OR (NEW.inicio, NEW.fim, NEW.situacao) IS DISTINCT FROM (OLD.inicio, OLD.fim, OLD.situacao)) THEN
    PERFORM private.avisa_ausencia(COALESCE(u.auth_user_id, u.user_id), NEW.inicio, NEW.fim)
       FROM public.acesso_usuario u WHERE NEW.colaborador_id IN (u.colaborador_id, u.dp_colaborador_id);
  END IF;
  RETURN NEW;
END
$function$;
DROP TRIGGER IF EXISTS trg_ferias_avisa_alcada ON public.tarefa_ferias;
CREATE TRIGGER trg_ferias_avisa_alcada AFTER INSERT OR UPDATE ON public.tarefa_ferias
  FOR EACH ROW EXECUTE FUNCTION private.ferias_avisa_alcada();

-- Pedido novo, ou primeira assinatura dada: quem ainda pode assinar é chamado. Liberado pelos dois:
-- os titulares ficam sabendo.
CREATE OR REPLACE FUNCTION private.dupla_avisa()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_solicitacao uuid := CASE WHEN TG_TABLE_NAME = 'aprovacao_assinaturas' THEN (to_jsonb(NEW) ->> 'solicitacao_id')::uuid ELSE (to_jsonb(NEW) ->> 'id')::uuid END;
  v_conta uuid;
  v_status text;
  v_texto text;
  v_assinaram uuid[];
  v_nomes text;
BEGIN
  SELECT s.conta_pagar_id, s.status, format('R$ %s, %s', translate(to_char(c.valor, 'FM999,999,999,990.00'), ',.', '.,'), COALESCE(c.fornecedor_nome, c.descricao, 'conta a pagar'))
    INTO v_conta, v_status, v_texto
    FROM public.solicitacoes_aprovacao s JOIN public.contas_pagar c ON c.id = s.conta_pagar_id WHERE s.id = v_solicitacao;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;
  SELECT array_agg(a.user_id), string_agg(COALESCE(p.full_name, p.email), ' e ' ORDER BY a.assinado_em) INTO v_assinaram, v_nomes
    FROM public.aprovacao_assinaturas a LEFT JOIN public.profiles p ON p.id = a.user_id
   WHERE a.solicitacao_id = v_solicitacao AND a.como = 'substituto';
  IF v_status = 'aprovado' AND cardinality(v_assinaram) >= 2 THEN
    PERFORM private.avisa_alcada(ARRAY(SELECT p.user_id FROM public.papeis_alcada_pagamento p WHERE p.ativo AND p.papel = 'diretora_financeira'),
                                 'Pagamento liberado por dois substitutos', v_texto || '. Assinaram ' || v_nomes || '.', v_conta);
  ELSIF v_status = 'pendente' AND cardinality(COALESCE(v_assinaram, '{}')) < 2
        AND private.valor_para_alcada(v_conta, (SELECT c.valor FROM public.contas_pagar c WHERE c.id = v_conta)) > private.alcada_limite_analista() THEN
    PERFORM private.avisa_alcada(ARRAY(SELECT x FROM private.substitutos_da_conta(v_conta) x WHERE x <> ALL (COALESCE(v_assinaram, '{}'))),
                                 'Pagamento espera a sua assinatura', v_texto || COALESCE('. Já assinou: ' || v_nomes, '') || '.', v_conta);
  END IF;
  RETURN NEW;
END
$function$;
DROP TRIGGER IF EXISTS trg_dupla_avisa ON public.solicitacoes_aprovacao;
CREATE TRIGGER trg_dupla_avisa AFTER INSERT OR UPDATE OF status ON public.solicitacoes_aprovacao
  FOR EACH ROW EXECUTE FUNCTION private.dupla_avisa();
DROP TRIGGER IF EXISTS trg_dupla_avisa ON public.aprovacao_assinaturas;
CREATE TRIGGER trg_dupla_avisa AFTER INSERT ON public.aprovacao_assinaturas
  FOR EACH ROW WHEN (NEW.como = 'substituto') EXECUTE FUNCTION private.dupla_avisa();
REVOKE ALL ON FUNCTION private.avisa_alcada(uuid[], text, text, uuid), private.avisa_ausencia(uuid, date, date),
  private.ferias_avisa_alcada(), private.dupla_avisa() FROM PUBLIC, anon, authenticated;

-- 2. A própria pessoa marca e encerra a ausência --------------------------------------------------------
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
  IF v_uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p WHERE p.user_id = v_uid AND p.ativo) THEN
    RAISE EXCEPTION 'Só quem tem papel na alçada marca a própria ausência' USING ERRCODE = '42501';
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
  PERFORM private.avisa_ausencia(v_uid, p_inicio, p_fim);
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
              WHEN private.substituto_vale(NEW.user_id, s.conta_pagar_id) THEN 'substituto' END
    INTO NEW.como FROM public.solicitacoes_aprovacao s WHERE s.id = NEW.solicitacao_id AND s.conta_pagar_id IS NOT NULL;
  IF NEW.como = 'substituto' THEN
    NEW.titular_ausente := private.titular_ausente();
  END IF;
  RETURN NEW;
END
$function$;

-- 4. Aprovar: titular sozinho, ou dois substitutos juntos ----------------------------------------------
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
    -- Titular ausente: valem dois substitutos, juntos.
    v_substituto := private.substituto_vale(v_uid, v_conta_pagar_id);
    IF NOT v_substituto THEN
      RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
        DETAIL = format(
          'Pagamento de R$ %s (R$ %s na alçada, com a ordem de compra e a soma do dia): até R$ %s aprova o analista financeiro; acima, só a Diretora Financeira.',
          v_valor, v_valor_alcada, private.alcada_limite_analista()
        );
    END IF;
    IF EXISTS (SELECT 1 FROM public.aprovacao_assinaturas a WHERE a.solicitacao_id = p_solicitacao_id AND a.user_id = v_uid) THEN
      RAISE EXCEPTION 'ja_assinou' USING ERRCODE = '22023',
        DETAIL = 'Você já assinou este pagamento. Falta a assinatura da outra pessoa.';
    END IF;
  END IF;

  v_quorum := private.quorum_aprovacao(v_empresa_id, v_valor);
  IF v_substituto THEN
    v_quorum := GREATEST(v_quorum, 2);
  END IF;

  INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id)
  VALUES (p_solicitacao_id, v_uid)
  ON CONFLICT (solicitacao_id, user_id) DO NOTHING;

  -- Quem aprova só lê a própria assinatura; a contagem é do banco.
  v_assinaturas := private.conta_assinaturas(p_solicitacao_id, v_substituto);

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

-- 5. O pagamento confere de novo, e quem pediu não paga ----------------------------------------------------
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
      -- Dupla: duas pessoas assinaram com a titular ausente e continuam com o papel de substituto.
      OR (SELECT count(DISTINCT v.user_id) >= 2 FROM validas v
           WHERE v.como = 'substituto'
             AND EXISTS (SELECT 1 FROM public.papeis_alcada_pagamento p
                          WHERE p.user_id = v.user_id AND p.ativo AND p.papel IN ('substituto_diretora', 'substituto_reserva')))
$function$;

CREATE OR REPLACE FUNCTION private.contas_pagar_alcada_aprovacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_caixa numeric;          -- o que já saiu pelo caixa para esta conta
  v_dia_caixa date;
  v_conciliada boolean;
  v_saida numeric;          -- o que terá sido pago com esta gravação
  v_dia date;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_montante numeric;       -- o valor que precisa estar aprovado
  v_pix numeric;
  v_limite numeric;
  v_quorum integer;
  v_dispensa boolean;
  v_solicitacao_id uuid;
  v_solicitacao_status text;
  v_assinaturas integer;
BEGIN
  IF NOT private.sessao_da_api() THEN
    RETURN NEW;
  END IF;

  -- Só a RPC de aprovação grava aprovado_por, e com o próprio aprovador.
  IF NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
     AND NOT (
       current_setting('app.aprovacao_rpc', true) IS NOT DISTINCT FROM 'on'
       AND NEW.aprovado_por IS NOT DISTINCT FROM v_uid
     ) THEN
    RAISE EXCEPTION 'aprovado_por só pode ser gravado pela aprovação formal do pagamento'
      USING ERRCODE = '42501',
            HINT = 'Use a solicitação de aprovação (aprovar_solicitacao_pagamento).';
  END IF;

  IF NOT ((NEW.status = 'pago' AND OLD.status IS DISTINCT FROM 'pago')
          OR (NEW.status = 'parcial' AND OLD.status IS DISTINCT FROM 'parcial'
              AND OLD.status IS DISTINCT FROM 'pago')
          OR COALESCE(NEW.valor_pago, 0) > COALESCE(OLD.valor_pago, 0)) THEN
    RETURN NEW;
  END IF;

  IF NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id
     OR (NEW.fornecedor_id IS NULL
         AND private.recebedor_digitado(NEW.fornecedor_nome, NEW.fornecedor_documento)
             IS DISTINCT FROM private.recebedor_digitado(OLD.fornecedor_nome, OLD.fornecedor_documento)) THEN
    RAISE EXCEPTION 'O fornecedor muda antes do pagamento, com nova aprovação'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.fornecedor_id IS NULL AND private.troca_para_dispensada(OLD.categoria_id, NEW.categoria_id) THEN
    RAISE EXCEPTION 'A categoria muda antes do pagamento, com nova aprovação'
      USING ERRCODE = '42501';
  END IF;
  PERFORM private.trava_chaves(private.chaves_do_recebedor(
    NEW.fornecedor_id, NEW.fornecedor_nome, NEW.fornecedor_documento, NEW.categoria_id));

  SELECT COALESCE(sum(m.valor), 0),
         (array_agg(m.data_movimentacao::date ORDER BY m.created_at DESC, m.id DESC))[1],
         COALESCE(bool_or(m.origem = 'conciliacao'), false)
    INTO v_caixa, v_dia_caixa, v_conciliada
    FROM public.movimentacoes m
   WHERE m.conta_pagar_id = NEW.id AND m.tipo = 'saida' AND m.deleted_at IS NULL;

  -- Com lançamento no caixa, a compensação da conciliação não é dinheiro que saiu.
  v_saida := GREATEST(v_caixa, COALESCE(NEW.valor_pago, 0)
    - CASE WHEN v_caixa > 0 THEN abs(COALESCE(NEW.valor_ajuste_conciliacao, 0)) ELSE 0 END);

  -- Juros e multa entram pela conciliação com o extrato; fora dela, só até o saldo.
  IF NOT v_conciliada AND v_saida > NEW.valor + 0.01 THEN
    RAISE EXCEPTION 'Pagamento maior que o saldo da conta'
      USING ERRCODE = '42501',
            DETAIL = format('conta_pagar %s: valor %s, pagamento %s', NEW.id, NEW.valor, v_saida);
  END IF;

  v_dia := COALESCE(v_dia_caixa,
                    CASE WHEN NEW.data_pagamento IS DISTINCT FROM OLD.data_pagamento THEN NEW.data_pagamento END,
                    v_hoje);
  IF v_dia > v_hoje THEN
    RAISE EXCEPTION 'A data do pagamento não pode ser futura' USING ERRCODE = '42501';
  END IF;
  NEW.data_pagamento := COALESCE(NEW.data_pagamento, v_dia);
  v_montante := GREATEST(OLD.valor, NEW.valor, v_saida);

  -- PIX reservado já passou pela alçada em reservar_pix_fornecedor. A baixa que o
  -- servidor registra depois vale até o valor enviado.
  IF v_uid IS NULL THEN
    SELECT COALESCE(sum(t.valor), 0) INTO v_pix
      FROM public.asaas_transfers t
     WHERE t.conta_pagar_id = NEW.id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED');
    IF v_pix > 0
       AND v_pix + 0.01 >= (CASE WHEN NEW.status = 'pago' THEN GREATEST(NEW.valor, v_saida) ELSE v_saida END) THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Todo pagamento passa pela alçada. A tarifa bancária, só quando ela ou a soma do dia passa
  -- do limite.
  v_dispensa := private.dispensa_aprovacao(NEW.id, NEW.fornecedor_id, NEW.categoria_id);
  IF (NOT v_dispensa
      OR private.valor_para_alcada(NEW.id, v_montante, v_dia) > private.alcada_limite_analista())
     AND NOT private.pagamento_na_alcada(NEW.id, v_montante, v_dia) THEN
    RAISE EXCEPTION '%', CASE
        WHEN v_dispensa THEN 'Pagamento acima da alçada exige aprovação'
        WHEN NEW.fornecedor_id IS NULL
         AND private.situacao_do_cadastro(NEW.id, NULL, NEW.categoria_id) IN ('ok', 'isento')
          THEN 'Pagamento exige aprovação na alçada'
        ELSE 'Pagamento a fornecedor exige aprovação na alçada' END
      USING ERRCODE = '42501',
            DETAIL = format(
              'conta_pagar %s: valor %s; até R$ %s aprova o analista financeiro, acima só a Diretora Financeira (contam a ordem de compra e a soma do dia)',
              NEW.id, v_montante, private.alcada_limite_analista()),
            HINT = 'Peça nova aprovação: o valor, o fornecedor ou a soma do dia mudou. Com juros ou multa, corrija antes o valor da conta.';
  END IF;

  -- Quem pediu não registra a saída do dinheiro. A conciliação só confirma o que o extrato mostra.
  IF NOT v_dispensa AND NOT v_conciliada AND private.pediu_e_quer_pagar(NEW.id, v_uid) THEN
    RAISE EXCEPTION 'Quem pediu o pagamento não pode pagar'
      USING ERRCODE = '42501', HINT = 'Outra pessoa do Financeiro registra este pagamento.';
  END IF;

  -- Mesma faixa da RPC: a mais alta cujo piso <= valor (empresa antes da
  -- global). O limite abaixo e o piso da faixa aplicavel: conta sem faixa
  -- ativa nao exige solicitacao de aprovacao.
  SELECT COALESCE(cf.valor_minimo_aprovacao, 0),
         private.quorum_aprovacao(NEW.empresa_id, v_montante)
    INTO v_limite, v_quorum
  FROM public.configuracoes_aprovacao cf
  WHERE cf.ativo IS TRUE
    AND (cf.empresa_id IS NULL OR cf.empresa_id = NEW.empresa_id)
  ORDER BY COALESCE(cf.empresa_id = NEW.empresa_id, false) DESC,
           (cf.valor_minimo_aprovacao IS NULL OR cf.valor_minimo_aprovacao <= v_montante) DESC,
           CASE WHEN cf.valor_minimo_aprovacao IS NULL OR cf.valor_minimo_aprovacao <= v_montante
                THEN cf.valor_minimo_aprovacao END DESC NULLS LAST,
           cf.valor_minimo_aprovacao ASC NULLS LAST
  LIMIT 1;

  IF NOT FOUND OR v_montante < v_limite THEN
    RETURN NEW;
  END IF;

  -- DESC sem NULLS LAST: mesma ordem do .order('solicitado_em', desc) do
  -- PostgREST usado pelo diálogo.
  SELECT s.id, s.status
    INTO v_solicitacao_id, v_solicitacao_status
  FROM public.solicitacoes_aprovacao s
  WHERE s.conta_pagar_id = NEW.id
  ORDER BY s.solicitado_em DESC, s.created_at DESC, s.id DESC
  LIMIT 1;

  IF v_solicitacao_status = 'aprovado' THEN
    -- Vale a assinatura de quem não pediu nem lançou, e até o valor que a pessoa viu.
    SELECT count(DISTINCT a.user_id)::int
      INTO v_assinaturas
    FROM public.aprovacao_assinaturas a
    JOIN public.solicitacoes_aprovacao s ON s.id = a.solicitacao_id
    WHERE a.solicitacao_id = v_solicitacao_id
      AND a.user_id IS DISTINCT FROM s.user_id
      AND a.user_id IS DISTINCT FROM s.solicitado_por
      AND a.user_id IS DISTINCT FROM NEW.user_id
      AND v_montante <= COALESCE(a.valor_assinado, 0) + 0.01;

    IF v_assinaturas >= v_quorum THEN
      RETURN NEW;
    END IF;
  END IF;

  RAISE EXCEPTION 'Pagamento acima da alçada exige aprovação'
    USING ERRCODE = '42501',
          DETAIL = format(
            'conta_pagar %s: valor %s >= alçada %s; solicitação mais recente: %s',
            NEW.id, v_montante, v_limite,
            COALESCE(v_solicitacao_status, 'nenhuma')
          );
END
$function$;

CREATE OR REPLACE FUNCTION public.reservar_pix_fornecedor(p_user_id uuid, p_empresa_id uuid, p_conta_pagar_id uuid, p_valor numeric, p_idempotency_key text, p_chave_informada text DEFAULT NULL::text, p_descricao text DEFAULT NULL::text, p_confirmar_duplicado boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_existente public.asaas_transfers%ROWTYPE;
  v_reserva public.asaas_transfers%ROWTYPE;
  v_conta record;
  v_chave public.fornecedor_chaves_pix%ROWTYPE;
  v_cnpj text;
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_duplicado boolean;
  v_gatilho text;
BEGIN
  IF p_user_id IS NULL OR p_empresa_id IS NULL OR p_conta_pagar_id IS NULL
     OR btrim(coalesce(p_idempotency_key, '')) = '' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'dados_incompletos',
      'mensagem', 'Informe a conta a pagar, a empresa e a chave de idempotência.');
  END IF;

  -- Idempotência: a mesma chave devolve a reserva existente, sem novo PIX.
  SELECT * INTO v_existente
    FROM public.asaas_transfers t
   WHERE t.empresa_id = p_empresa_id AND t.idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('liberado', true, 'nova', false, 'reserva', to_jsonb(v_existente));
  END IF;

  SELECT cp.id, cp.empresa_id, cp.fornecedor_id, cp.valor, cp.valor_pago, cp.status, cp.deleted_at
    INTO v_conta
    FROM public.contas_pagar cp
   WHERE cp.id = p_conta_pagar_id;

  IF NOT FOUND OR v_conta.deleted_at IS NOT NULL OR v_conta.empresa_id IS DISTINCT FROM p_empresa_id THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_nao_encontrada',
      'mensagem', 'Conta a pagar não encontrada nesta empresa.');
  END IF;

  IF v_conta.fornecedor_id IS NULL THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_sem_fornecedor',
      'mensagem', 'O PIX só sai para conta a pagar de fornecedor cadastrado.');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('pix_fornecedor:' || v_conta.fornecedor_id::text, 0));
  PERFORM private.trava_fornecedor(v_conta.fornecedor_id);

  IF v_conta.status IN ('pago', 'cancelado') THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'conta_encerrada',
      'mensagem', 'Esta conta já está paga ou cancelada.');
  END IF;

  -- EX-02: mesmo gate do trigger trg_contas_pagar_parcela_liberada (DD-48,
  -- RN-34), aplicado aqui — antes de existir qualquer reserva em
  -- asaas_transfers, não só na hora de marcar "pago".
  SELECT p.gatilho INTO v_gatilho
    FROM public.pagamento_solicitado_parcelas p
   WHERE p.conta_pagar_id = v_conta.id AND p.liberacao_status <> 'liberada';
  IF FOUND THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'parcela_aguardando_gatilho',
      'mensagem', format('Parcela aguardando o gatilho "%s": ainda não pode ser paga.', v_gatilho));
  END IF;

  IF p_valor IS NULL OR p_valor <= 0
     OR p_valor > v_conta.valor - GREATEST(coalesce(v_conta.valor_pago, 0), (
          SELECT coalesce(sum(t.valor), 0) FROM public.asaas_transfers t
           WHERE t.conta_pagar_id = v_conta.id AND coalesce(t.status, '') NOT IN ('FAILED', 'CANCELLED'))) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'valor_invalido',
      'mensagem', 'O valor precisa ser positivo e no máximo o saldo da conta.');
  END IF;

  SELECT * INTO v_chave
    FROM public.fornecedor_chaves_pix c
   WHERE c.fornecedor_id = v_conta.fornecedor_id
     AND c.status <> 'revogada';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_nao_cadastrada',
      'mensagem', 'O fornecedor não tem chave PIX cadastrada.');
  END IF;

  IF v_chave.status <> 'validada' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_aguardando_validacao',
      'mensagem', 'A chave PIX do fornecedor aguarda a validação por videochamada gravada.');
  END IF;

  IF v_chave.cadastrada_em > now() - interval '24 hours' THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_em_espera',
      'mensagem', 'Chave PIX nova ou trocada: o pagamento só é liberado 24 h depois do cadastro.',
      'liberada_em', v_chave.cadastrada_em + interval '24 hours');
  END IF;

  SELECT regexp_replace(coalesce(f.cnpj, f.cnpj_cpf, ''), '[^0-9]', '', 'g')
    INTO v_cnpj
    FROM public.fornecedores f
   WHERE f.id = v_conta.fornecedor_id;

  IF v_chave.empresa_id IS DISTINCT FROM p_empresa_id
     OR coalesce(v_cnpj, '') = '' OR v_chave.titular_documento IS DISTINCT FROM v_cnpj THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'titular_diferente',
      'mensagem', 'O titular da chave PIX não é o CNPJ do fornecedor.');
  END IF;

  IF btrim(coalesce(p_chave_informada, '')) <> ''
     AND private.normalizar_chave_pix(p_chave_informada, v_chave.tipo_chave)
         IS DISTINCT FROM private.normalizar_chave_pix(v_chave.chave_pix, v_chave.tipo_chave) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'chave_diferente_do_cadastro',
      'mensagem', 'A chave informada não é a chave cadastrada e validada do fornecedor.');
  END IF;

  IF private.pediu_e_quer_pagar(v_conta.id, p_user_id) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'quem_pediu_nao_paga',
      'mensagem', 'Quem pediu o pagamento não pode pagar. Outra pessoa do Financeiro envia este PIX.');
  END IF;

  IF NOT private.pagamento_fornecedor_aprovado(v_conta.id, GREATEST(v_conta.valor, p_valor)) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'sem_aprovacao_na_alcada',
      'mensagem', format(
        'Pagamento sem aprovação na alçada: até R$ %s aprova o analista financeiro; acima, só a Diretora Financeira. Contam a ordem de compra e a soma do dia do fornecedor.',
        private.alcada_limite_analista()));
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.asaas_transfers t
     WHERE t.fornecedor_id = v_conta.fornecedor_id
       AND t.valor = p_valor
       AND t.chave_pix = v_chave.chave_pix
       AND coalesce(t.status, '') NOT IN ('FAILED', 'CANCELLED')
       AND (t.created_at AT TIME ZONE 'America/Sao_Paulo')::date = v_hoje
  ) INTO v_duplicado;

  IF v_duplicado AND NOT coalesce(p_confirmar_duplicado, false) THEN
    RETURN jsonb_build_object('liberado', false, 'codigo', 'possivel_duplicidade',
      'mensagem', 'Já existe PIX hoje para este fornecedor, com a mesma chave e o mesmo valor. Confirme para pagar de novo.');
  END IF;

  INSERT INTO public.asaas_transfers
    (empresa_id, valor, chave_pix, tipo_chave, descricao, status, idempotency_key, user_id,
     conta_pagar_id, fornecedor_id, fornecedor_chave_pix_id, metadata)
  VALUES
    (p_empresa_id, p_valor, v_chave.chave_pix, v_chave.tipo_chave, p_descricao, 'PENDING',
     p_idempotency_key, p_user_id, v_conta.id, v_conta.fornecedor_id, v_chave.id,
     jsonb_build_object('duplicidade_confirmada', v_duplicado))
  ON CONFLICT (empresa_id, idempotency_key) DO NOTHING
  RETURNING * INTO v_reserva;

  IF v_reserva.id IS NULL THEN
    SELECT * INTO v_existente
      FROM public.asaas_transfers t
     WHERE t.empresa_id = p_empresa_id AND t.idempotency_key = p_idempotency_key;
    RETURN jsonb_build_object('liberado', true, 'nova', false, 'reserva', to_jsonb(v_existente));
  END IF;

  RETURN jsonb_build_object('liberado', true, 'nova', true, 'reserva', to_jsonb(v_reserva));
END
$function$;

CREATE OR REPLACE FUNCTION private.assinatura_devolucao_na_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_valor numeric;
  v_conta uuid;
BEGIN
  SELECT d.valor, d.conta_pagar_id INTO v_valor, v_conta
    FROM public.solicitacoes_aprovacao s
    JOIN public.devolucoes_sinal d ON d.conta_pagar_id = s.conta_pagar_id
   WHERE s.id = NEW.solicitacao_id;
  IF FOUND AND NOT private.aprovador_na_alcada(NEW.user_id, v_valor) AND NOT private.substituto_vale(NEW.user_id, v_conta) THEN
    RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
      DETAIL = 'Devolução de sinal segue a alçada de pagamento: analista até o limite, acima só a Diretora Financeira.';
  END IF;
  RETURN NEW;
END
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
  v_solicitacao uuid;
BEGIN
  SELECT * INTO v_conta FROM public.contas_pagar WHERE id = p_conta_pagar_id;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_conta.empresa_id) THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;
  v_na_alcada := private.valor_para_alcada(v_conta.id, v_conta.valor, p_dia);
  v_exige := NOT private.dispensa_aprovacao(v_conta.id, v_conta.fornecedor_id, v_conta.categoria_id)
          OR v_na_alcada > private.alcada_limite_analista();
  SELECT x.id INTO v_solicitacao FROM public.solicitacoes_aprovacao x WHERE x.conta_pagar_id = v_conta.id
   ORDER BY x.solicitado_em DESC, x.created_at DESC, x.id DESC LIMIT 1;
  RETURN jsonb_build_object(
    'exige', v_exige,
    'liberada', CASE WHEN v_exige THEN private.pagamento_na_alcada(v_conta.id, v_conta.valor, p_dia) END,
    'valor_na_alcada', v_na_alcada,
    'limite_analista', private.alcada_limite_analista(),
    'cadastro', private.situacao_do_cadastro(v_conta.id, v_conta.fornecedor_id, v_conta.categoria_id),
    'eu_pedi', v_exige AND private.pediu_e_quer_pagar(v_conta.id, auth.uid()),
    'titular_ausente', v_ausente,
    -- Só interessa com a titular ausente: quem pode assinar esta conta, dois a dois.
    'substitutos', CASE WHEN v_ausente IS NOT NULL THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object('nome', COALESCE(p.full_name, p.email), 'eu', x.id = auth.uid()) ORDER BY COALESCE(p.full_name, p.email))
        FROM private.substitutos_da_conta(v_conta.id) x(id) LEFT JOIN public.profiles p ON p.id = x.id), '[]'::jsonb) END,
    'assinaturas', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('nome', COALESCE(p.full_name, p.email), 'em', a.assinado_em, 'como', a.como, 'eu', a.user_id = auth.uid()) ORDER BY a.assinado_em)
        FROM public.aprovacao_assinaturas a LEFT JOIN public.profiles p ON p.id = a.user_id
       WHERE a.solicitacao_id = v_solicitacao), '[]'::jsonb));
END
$function$;
