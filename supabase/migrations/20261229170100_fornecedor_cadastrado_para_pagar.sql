-- Conta a pagar exige fornecedor cadastrado para pagar. Começa avisando, sem bloquear.
--
-- Decisões:
--   * o cadastro de fornecedor é do Singu; aqui a conta escolhe quem já existe lá;
--   * tributos, salários e tarifas bancárias ficam fora do aviso, por categoria: quem recebe
--     já é conhecido (governo, colaborador e banco). O administrador muda a lista na tela, e
--     fica gravado quem mudou e quando;
--   * fornecedor digitado passa pela mesma alçada do cadastrado: até o limite aprova o analista;
--   * tributo, salário e devolução ao cliente também: a dispensa é só do cadastro;
--   * tarifa bancária é a única sem aprovação até o limite, porque o banco já debitou. Fica
--     registrada, aparece no painel e, quando as tarifas do dia passam do limite, segue com a
--     Diretora. Em nome de fornecedor cadastrado, ou trocada depois de lançada, pede aprovação;
--   * o bloqueio existe e nasce desligado.
--
-- O que muda:
--   1. a soma do dia junta também as contas com o mesmo nome ou documento digitado, e o que foi
--      digitado com o cadastro correspondente;
--   2. conta sem fornecedor cadastrado também pede aprovação;
--   3. pagamento sem cadastro fica registrado; com o bloqueio ligado, é recusado.
--
-- Nada é apagado e nenhuma conta existente muda.

-- 1. Dados ----------------------------------------------------------------------
ALTER TABLE public.contas_pagar ADD COLUMN IF NOT EXISTS fornecedor_documento text;
COMMENT ON COLUMN public.contas_pagar.fornecedor_documento IS
  'CNPJ ou CPF digitado quando o fornecedor ainda não tem cadastro. Com cadastro, vale o do fornecedor.';
ALTER TABLE public.fornecedores ADD COLUMN IF NOT EXISTS singu_empresa_id uuid;
COMMENT ON COLUMN public.fornecedores.singu_empresa_id IS
  'Empresa correspondente no Singu, que é o dono do cadastro.';
CREATE UNIQUE INDEX IF NOT EXISTS fornecedores_singu_empresa_key
  ON public.fornecedores (empresa_id, singu_empresa_id) WHERE singu_empresa_id IS NOT NULL;

-- Cada linha é uma mudança; vale a última de cada chave. Ninguém altera nem apaga.
CREATE TABLE IF NOT EXISTS public.exigencia_fornecedor_registro (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('isencao', 'bloqueio', 'sem_aprovacao')),
  categoria_id uuid REFERENCES public.categorias(id),
  ligado boolean NOT NULL,
  motivo text,
  alterado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  alterado_em timestamptz NOT NULL DEFAULT now(),
  CHECK ((tipo = 'bloqueio') = (categoria_id IS NULL))
);
COMMENT ON TABLE public.exigencia_fornecedor_registro IS
  'Categorias dispensadas de fornecedor cadastrado, a que paga sem aprovação e a chave do bloqueio, com quem mudou e quando.';
CREATE INDEX IF NOT EXISTS exigencia_fornecedor_registro_categoria ON public.exigencia_fornecedor_registro (categoria_id);
CREATE INDEX IF NOT EXISTS exigencia_fornecedor_registro_alterado_por ON public.exigencia_fornecedor_registro (alterado_por);
CREATE INDEX IF NOT EXISTS exigencia_fornecedor_registro_chave
  ON public.exigencia_fornecedor_registro (tipo, categoria_id, id DESC);

-- Pagamento feito sem fornecedor cadastrado, com o retrato do momento.
CREATE TABLE IF NOT EXISTS public.pagamentos_sem_cadastro (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conta_pagar_id uuid NOT NULL REFERENCES public.contas_pagar(id) ON DELETE CASCADE,
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  situacao text NOT NULL CHECK (situacao IN ('avisado', 'isento')),
  sem_aprovacao boolean NOT NULL DEFAULT false,
  valor_pago numeric NOT NULL,
  fornecedor_nome text,
  fornecedor_documento text,
  categoria_id uuid,
  pago_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.pagamentos_sem_cadastro IS
  'Pagamentos de conta sem fornecedor cadastrado: os avisados e os dispensados pela categoria.';
CREATE INDEX IF NOT EXISTS pagamentos_sem_cadastro_conta ON public.pagamentos_sem_cadastro (conta_pagar_id);
CREATE INDEX IF NOT EXISTS pagamentos_sem_cadastro_pago_por ON public.pagamentos_sem_cadastro (pago_por);
CREATE INDEX IF NOT EXISTS pagamentos_sem_cadastro_empresa
  ON public.pagamentos_sem_cadastro (empresa_id, criado_em DESC);

ALTER TABLE public.exigencia_fornecedor_registro ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagamentos_sem_cadastro ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exigencia_fornecedor_registro, public.pagamentos_sem_cadastro
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.exigencia_fornecedor_registro, public.pagamentos_sem_cadastro
  TO authenticated, service_role;
DROP POLICY IF EXISTS exigencia_fornecedor_registro_ler ON public.exigencia_fornecedor_registro;
CREATE POLICY exigencia_fornecedor_registro_ler ON public.exigencia_fornecedor_registro
  FOR SELECT TO authenticated
  USING (public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
         AND (categoria_id IS NULL OR EXISTS (
           SELECT 1 FROM public.categorias c
            WHERE c.id = categoria_id AND public.empresa_acessivel(c.empresa_id))));
DROP POLICY IF EXISTS pagamentos_sem_cadastro_ler ON public.pagamentos_sem_cadastro;
CREATE POLICY pagamentos_sem_cadastro_ler ON public.pagamentos_sem_cadastro
  FOR SELECT TO authenticated
  USING (public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
         AND public.empresa_acessivel(empresa_id));

-- 2. Quem recebe -----------------------------------------------------------------------
-- Compara nomes sem acento, pontuação, espaço, caixa e tipo de empresa: "Gráfica Boa Vista Ltda."
-- = "GRAFICA BOAVISTA", "J.B. Silva" = "JB Silva". O acento pode vir solto da letra, como no
-- texto copiado de PDF.
CREATE OR REPLACE FUNCTION private.nome_normalizado(p_nome text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT NULLIF(replace(regexp_replace(
    btrim(regexp_replace(
      regexp_replace(normalize(lower(COALESCE(p_nome, '')), NFKD), '[\u0300-\u036f]', '', 'g'),
      '[^a-z0-9]+', ' ', 'g')),
    '( (ltda|limitada|me|epp|eireli|mei|sa|s a|cia))+$', ''), ' ', ''), '')
$function$;

-- Só letras e números: o CNPJ pode ter letras desde julho de 2026.
CREATE OR REPLACE FUNCTION private.documento_normalizado(p_documento text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT NULLIF(regexp_replace(upper(COALESCE(p_documento, '')), '[^0-9A-Z]', '', 'g'), '')
$function$;

-- Identidade digitada na conta: mudou, pede nova aprovação.
CREATE OR REPLACE FUNCTION private.recebedor_digitado(p_nome text, p_documento text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT COALESCE(private.nome_normalizado(p_nome), '') || '|'
      || COALESCE(private.documento_normalizado(p_documento), '')
$function$;

-- Planilha perde o zero da frente: 12 ou 13 números são um CNPJ; 9 ou 10, um CPF.
CREATE OR REPLACE FUNCTION private.chave_documento(p_documento text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO ''
AS $function$
  SELECT CASE WHEN d ~ '^[0-9]{12,13}$' THEN 'doc:' || lpad(d, 14, '0')
              WHEN d ~ '^[0-9]{9,10}$' THEN 'doc:' || lpad(d, 11, '0')
              WHEN length(d) IN (11, 14) THEN 'doc:' || d END
    FROM (SELECT private.documento_normalizado(p_documento)) x(d)
$function$;

-- Por quais nomes e documentos cada fornecedor cadastrado é reconhecido.
CREATE TABLE IF NOT EXISTS private.fornecedor_chaves (
  chave text NOT NULL,
  fornecedor_id uuid NOT NULL REFERENCES public.fornecedores(id) ON DELETE CASCADE,
  PRIMARY KEY (chave, fornecedor_id)
);
CREATE INDEX IF NOT EXISTS fornecedor_chaves_fornecedor ON private.fornecedor_chaves (fornecedor_id);
ALTER TABLE private.fornecedor_chaves ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.fornecedor_chaves FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.chaves_do_cadastro(f public.fornecedores)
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
$function$;

CREATE OR REPLACE FUNCTION private.fornecedor_guarda_chaves()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  DELETE FROM private.fornecedor_chaves c WHERE c.fornecedor_id = NEW.id;
  INSERT INTO private.fornecedor_chaves (chave, fornecedor_id)
  SELECT k, NEW.id FROM private.chaves_do_cadastro(NEW) k;
  RETURN NULL;
END
$function$;
DROP TRIGGER IF EXISTS trg_fornecedor_guarda_chaves ON public.fornecedores;
CREATE TRIGGER trg_fornecedor_guarda_chaves
  AFTER INSERT OR UPDATE OF razao_social, nome_fantasia, nome, cnpj, cnpj_cpf ON public.fornecedores
  FOR EACH ROW EXECUTE FUNCTION private.fornecedor_guarda_chaves();
INSERT INTO private.fornecedor_chaves (chave, fornecedor_id)
SELECT k, f.id FROM public.fornecedores f, LATERAL private.chaves_do_cadastro(f) k
ON CONFLICT DO NOTHING;

-- Última mudança de cada chave; sem registro, desligado.
CREATE OR REPLACE FUNCTION private.exigencia_fornecedor_ligada(p_tipo text, p_categoria_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT COALESCE((SELECT r.ligado FROM public.exigencia_fornecedor_registro r
                    WHERE r.tipo = p_tipo AND r.categoria_id IS NOT DISTINCT FROM p_categoria_id
                    ORDER BY r.id DESC LIMIT 1), false)
$function$;

CREATE OR REPLACE FUNCTION private.categoria_dispensada(p_categoria_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p_categoria_id IS NOT NULL AND private.exigencia_fornecedor_ligada('isencao', p_categoria_id)
$function$;

-- Tarifa bancária: a migration marca, e nenhuma tela muda. Vale enquanto for dispensada do cadastro.
CREATE OR REPLACE FUNCTION private.categoria_sem_aprovacao(p_categoria_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT private.categoria_dispensada(p_categoria_id)
     AND private.exigencia_fornecedor_ligada('sem_aprovacao', p_categoria_id)
$function$;

-- Por onde duas contas são reconhecidas como do mesmo recebedor: cadastro, documento ou nome.
-- O que foi digitado traz junto as chaves do cadastro correspondente: uma conta com o nome e
-- outra com o CNPJ do mesmo fornecedor se encontram. As tarifas bancárias do dia somam todas
-- juntas, seja qual for o nome. Sem nada disso, juntam-se as dispensadas da mesma categoria e,
-- à parte, todas as sem identificação.
CREATE OR REPLACE FUNCTION private.chaves_do_recebedor(
  p_fornecedor_id uuid, p_nome text, p_documento text, p_categoria_id uuid)
RETURNS text[]
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH digitadas AS (
    SELECT v.chave
      FROM (VALUES (private.chave_documento(p_documento)),
                   ('nome:' || private.nome_normalizado(p_nome))) v(chave)
     WHERE v.chave IS NOT NULL
  ),
  cadastros AS (
    SELECT p_fornecedor_id AS id WHERE p_fornecedor_id IS NOT NULL
    UNION
    SELECT c.fornecedor_id FROM digitadas d JOIN private.fornecedor_chaves c ON c.chave = d.chave
  ),
  k AS (
    SELECT chave FROM digitadas
    UNION
    SELECT 'forn:' || x.id FROM cadastros x
    UNION
    SELECT c.chave FROM cadastros x JOIN private.fornecedor_chaves c ON c.fornecedor_id = x.id
    UNION
    SELECT 'tarifa-bancaria' WHERE private.categoria_sem_aprovacao(p_categoria_id)
  )
  SELECT COALESCE(
    (SELECT array_agg(chave ORDER BY chave) FROM k),
    ARRAY[CASE WHEN p_categoria_id IS NOT NULL AND private.exigencia_fornecedor_ligada('isencao', p_categoria_id)
               THEN 'categoria:' || p_categoria_id ELSE 'sem-identificacao' END])
$function$;

-- Um pagamento por vez para o mesmo recebedor, sempre na mesma ordem de travas.
CREATE OR REPLACE FUNCTION private.trava_chaves(p_chaves text[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_chave text;
BEGIN
  FOR v_chave IN SELECT DISTINCT c FROM unnest(p_chaves) c ORDER BY 1 LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended('alcada:' || v_chave, 0));
  END LOOP;
END
$function$;

-- O PIX reservado usa a mesma trava do pagamento manual.
CREATE OR REPLACE FUNCTION private.trava_fornecedor(p_fornecedor_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT private.trava_chaves(private.chaves_do_recebedor(p_fornecedor_id, NULL, NULL, NULL))
$function$;

REVOKE ALL ON FUNCTION private.nome_normalizado(text), private.documento_normalizado(text),
  private.recebedor_digitado(text, text),
  private.chave_documento(text), private.exigencia_fornecedor_ligada(text, uuid),
  private.chaves_do_recebedor(uuid, text, text, uuid), private.trava_chaves(text[]),
  private.trava_fornecedor(uuid), private.chaves_do_cadastro(public.fornecedores),
  private.fornecedor_guarda_chaves()
  FROM PUBLIC, anon, authenticated;

-- Conta que virou de categoria dispensada depois de lançada: não perde a aprovação.
CREATE TABLE IF NOT EXISTS private.contas_dispensadas_depois (
  conta_pagar_id uuid PRIMARY KEY REFERENCES public.contas_pagar(id) ON DELETE CASCADE,
  categoria_id uuid NOT NULL,
  trocada_por uuid,
  trocada_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.contas_dispensadas_depois ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.contas_dispensadas_depois FROM PUBLIC, anon, authenticated, service_role;

-- A troca de categoria tira alguma exigência da conta?
CREATE OR REPLACE FUNCTION private.troca_para_dispensada(p_de uuid, p_para uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p_para IS DISTINCT FROM p_de
     AND ((private.categoria_dispensada(p_para) AND NOT private.categoria_dispensada(p_de))
          OR (private.categoria_sem_aprovacao(p_para) AND NOT private.categoria_sem_aprovacao(p_de)))
$function$;

-- Até o limite do analista, só a tarifa bancária lançada assim desde o começo é paga sem
-- aprovação. Fornecedor cadastrado ou digitado, tributo, salário e devolução passam pela alçada.
CREATE OR REPLACE FUNCTION private.dispensa_aprovacao(
  p_conta_pagar_id uuid, p_fornecedor_id uuid, p_categoria_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT p_fornecedor_id IS NULL
     AND private.categoria_sem_aprovacao(p_categoria_id)
     AND NOT EXISTS (SELECT 1 FROM public.devolucoes_sinal d WHERE d.conta_pagar_id = p_conta_pagar_id)
     AND NOT EXISTS (SELECT 1 FROM private.contas_dispensadas_depois x WHERE x.conta_pagar_id = p_conta_pagar_id)
     -- Nome ou documento de fornecedor cadastrado: é pagamento a fornecedor, não tarifa.
     AND NOT EXISTS (SELECT 1 FROM public.contas_pagar c,
                            unnest(private.chaves_do_recebedor(NULL, c.fornecedor_nome, c.fornecedor_documento, NULL)) k
                      WHERE c.id = p_conta_pagar_id AND k LIKE 'forn:%')
$function$;
REVOKE ALL ON FUNCTION private.categoria_dispensada(uuid), private.categoria_sem_aprovacao(uuid),
  private.troca_para_dispensada(uuid, uuid), private.dispensa_aprovacao(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.dispensa_aprovacao(uuid, uuid, uuid) TO authenticated;

-- 3. Soma do dia e alçada, agora também para quem não tem cadastro -------------------------
-- Mesma regra da 20261228160400; muda só como o recebedor é reconhecido.
CREATE OR REPLACE FUNCTION private.valor_para_alcada(
  p_conta_pagar_id uuid, p_valor numeric, p_dia date DEFAULT NULL)
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH conta AS (
    SELECT c.id, c.data_vencimento,
           private.chaves_do_recebedor(c.fornecedor_id, c.fornecedor_nome, c.fornecedor_documento, c.categoria_id) AS chaves,
           COALESCE(p_dia, (now() AT TIME ZONE 'America/Sao_Paulo')::date) AS dia
      FROM public.contas_pagar c
     WHERE c.id = p_conta_pagar_id
  ),
  -- Só as contas que vencem no mesmo dia ou de que saiu dinheiro no dia do pagamento.
  candidatas AS (
    SELECT o.id FROM conta k JOIN public.contas_pagar o ON o.data_vencimento = k.data_vencimento
    UNION
    SELECT o.id FROM conta k JOIN public.contas_pagar o
        ON (COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial'))
       AND COALESCE(o.data_pagamento, (o.updated_at AT TIME ZONE 'America/Sao_Paulo')::date) = k.dia
    UNION
    SELECT x.conta_pagar_id FROM conta k JOIN public.movimentacoes x
        ON x.data_movimentacao::date = k.dia AND x.tipo = 'saida' AND x.conta_pagar_id IS NOT NULL
    UNION
    SELECT x.conta_pagar_id FROM conta k JOIN public.asaas_transfers x
        ON (x.created_at AT TIME ZONE 'America/Sao_Paulo')::date = k.dia AND x.conta_pagar_id IS NOT NULL
  ),
  outras AS (
    SELECT GREATEST(o.valor, COALESCE(o.valor_pago, 0), COALESCE(m.total, 0), COALESCE(t.total, 0)) AS valor,
           (o.deleted_at IS NULL AND o.status <> 'cancelado') AS em_uso,
           (o.data_vencimento = k.data_vencimento) AS vence_no_dia,
           (COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial')
            OR COALESCE(m.total, 0) > 0 OR COALESCE(t.total, 0) > 0) AS saiu_dinheiro,
           (COALESCE(m.no_dia, false) OR COALESCE(t.no_dia, false)
            OR ((COALESCE(o.valor_pago, 0) > 0 OR o.status IN ('pago', 'parcial'))
                AND COALESCE(o.data_pagamento, (o.updated_at AT TIME ZONE 'America/Sao_Paulo')::date) = k.dia)
           ) AS saiu_no_dia
      FROM conta k
      JOIN public.contas_pagar o
        ON o.id <> k.id AND o.id IN (SELECT id FROM candidatas)
       AND private.chaves_do_recebedor(o.fornecedor_id, o.fornecedor_nome, o.fornecedor_documento, o.categoria_id) && k.chaves
      LEFT JOIN LATERAL (
        SELECT GREATEST(sum(x.valor) FILTER (WHERE x.deleted_at IS NULL), max(x.valor)) AS total,
               bool_or(x.data_movimentacao::date = k.dia) AS no_dia
          FROM public.movimentacoes x
         WHERE x.conta_pagar_id = o.id AND x.tipo = 'saida'
           AND (x.deleted_at IS NULL OR x.origem IS DISTINCT FROM 'conciliacao')) m ON true
      LEFT JOIN LATERAL (
        SELECT sum(x.valor) AS total,
               bool_or((x.created_at AT TIME ZONE 'America/Sao_Paulo')::date = k.dia) AS no_dia
          FROM public.asaas_transfers x
         WHERE x.conta_pagar_id = o.id AND COALESCE(x.status, '') NOT IN ('FAILED', 'CANCELLED')) t ON true
  ),
  ordem AS (
    SELECT COALESCE(sum(p.valor_solicitado), 0) AS total
      FROM public.pagamento_solicitado_parcelas p
     WHERE p.supply_pedido_compra_id = (
             SELECT x.supply_pedido_compra_id
               FROM public.pagamento_solicitado_parcelas x
              WHERE x.conta_pagar_id = p_conta_pagar_id
              LIMIT 1)
  )
  SELECT GREATEST(
    p_valor + (SELECT COALESCE(sum(valor), 0) FROM outras
                WHERE saiu_no_dia OR (vence_no_dia AND (em_uso OR saiu_dinheiro))),
    (SELECT total FROM ordem))
$function$;

-- Precisa de cadastro? 'ok' (tem, ou é devolução ao cliente), 'isento', 'avisar' ou 'bloquear'.
CREATE OR REPLACE FUNCTION private.situacao_do_cadastro(
  p_conta_pagar_id uuid, p_fornecedor_id uuid, p_categoria_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN p_fornecedor_id IS NOT NULL
      OR EXISTS (SELECT 1 FROM public.devolucoes_sinal d WHERE d.conta_pagar_id = p_conta_pagar_id) THEN 'ok'
    WHEN private.categoria_dispensada(p_categoria_id) THEN 'isento'
    WHEN private.exigencia_fornecedor_ligada('bloqueio') THEN 'bloquear'
    ELSE 'avisar'
  END
$function$;
REVOKE ALL ON FUNCTION private.situacao_do_cadastro(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Para a tela: a conta exige aprovação, a que existe ainda vale e o cadastro está em ordem?
CREATE OR REPLACE FUNCTION public.situacao_aprovacao_conta(p_conta_pagar_id uuid, p_dia date DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_conta public.contas_pagar%ROWTYPE;
  v_na_alcada numeric;
  v_exige boolean;
BEGIN
  SELECT * INTO v_conta FROM public.contas_pagar WHERE id = p_conta_pagar_id;
  IF NOT FOUND OR NOT public.empresa_acessivel(v_conta.empresa_id) THEN
    RAISE EXCEPTION 'conta_pagar_inacessivel' USING ERRCODE = '42501';
  END IF;
  v_na_alcada := private.valor_para_alcada(v_conta.id, v_conta.valor, p_dia);
  v_exige := NOT private.dispensa_aprovacao(v_conta.id, v_conta.fornecedor_id, v_conta.categoria_id)
          OR v_na_alcada > private.alcada_limite_analista();
  RETURN jsonb_build_object(
    'exige', v_exige,
    'liberada', CASE WHEN v_exige THEN private.pagamento_na_alcada(v_conta.id, v_conta.valor, p_dia) END,
    'valor_na_alcada', v_na_alcada,
    'limite_analista', private.alcada_limite_analista(),
    'cadastro', private.situacao_do_cadastro(v_conta.id, v_conta.fornecedor_id, v_conta.categoria_id));
END
$function$;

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
    RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
      DETAIL = format(
        'Pagamento de R$ %s (R$ %s na alçada, com a ordem de compra e a soma do dia): até R$ %s aprova o analista financeiro; acima, só a Diretora Financeira.',
        v_valor, v_valor_alcada, private.alcada_limite_analista()
      );
  END IF;

  v_quorum := private.quorum_aprovacao(v_empresa_id, v_valor);

  INSERT INTO public.aprovacao_assinaturas (solicitacao_id, user_id)
  VALUES (p_solicitacao_id, v_uid)
  ON CONFLICT (solicitacao_id, user_id) DO NOTHING;

  SELECT COUNT(DISTINCT user_id)::int
    INTO v_assinaturas
  FROM public.aprovacao_assinaturas
  WHERE solicitacao_id = p_solicitacao_id;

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

CREATE OR REPLACE FUNCTION private.contas_pagar_registro_da_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_com_pagamento boolean;
BEGIN
  IF NOT private.sessao_da_api() THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Quem lançou é quem está logado.
    IF v_uid IS NOT NULL THEN
      NEW.user_id := v_uid;
    END IF;
    NEW.aprovado_por := NULL;
    -- A parcela do Supply quitada só com crédito do fornecedor (valor 0, lançada pelo
    -- servidor) é a única que nasce paga: não há dinheiro a sair.
    IF (NEW.status IN ('pago', 'parcial') OR COALESCE(NEW.valor_pago, 0) > 0)
       AND (v_uid IS NOT NULL OR NEW.valor > 0 OR COALESCE(NEW.valor_pago, 0) > 0) THEN
      RAISE EXCEPTION 'Conta a pagar nasce em aberto'
        USING ERRCODE = '42501',
              HINT = 'Cadastre a conta, peça a aprovação quando for o caso e registre o pagamento.';
    END IF;
    RETURN NEW;
  END IF;

  v_com_pagamento := OLD.status IN ('pago', 'parcial') OR COALESCE(OLD.valor_pago, 0) > 0
    OR EXISTS (SELECT 1 FROM public.asaas_transfers t
                WHERE t.conta_pagar_id = OLD.id AND COALESCE(t.status, '') NOT IN ('FAILED', 'CANCELLED'))
    OR EXISTS (SELECT 1 FROM public.movimentacoes m
                WHERE m.conta_pagar_id = OLD.id AND m.tipo = 'saida' AND m.deleted_at IS NULL);

  IF TG_OP = 'DELETE' THEN
    IF v_com_pagamento THEN
      RAISE EXCEPTION 'Conta com pagamento não é excluída' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Quem lançou a conta não muda' USING ERRCODE = '42501';
  END IF;
  IF NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id THEN
    IF NEW.fornecedor_id IS NULL THEN
      RAISE EXCEPTION 'Conta de fornecedor não fica sem fornecedor'
        USING ERRCODE = '42501', HINT = 'Troque pelo fornecedor certo ou cancele a conta.';
    END IF;
    IF v_com_pagamento THEN
      RAISE EXCEPTION 'O fornecedor de conta com pagamento não muda' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF v_com_pagamento AND NEW.fornecedor_id IS NULL
     AND private.recebedor_digitado(NEW.fornecedor_nome, NEW.fornecedor_documento)
         IS DISTINCT FROM private.recebedor_digitado(OLD.fornecedor_nome, OLD.fornecedor_documento) THEN
    RAISE EXCEPTION 'O fornecedor de conta com pagamento não muda' USING ERRCODE = '42501';
  END IF;
  IF private.troca_para_dispensada(OLD.categoria_id, NEW.categoria_id) THEN
    INSERT INTO private.contas_dispensadas_depois (conta_pagar_id, categoria_id, trocada_por)
    VALUES (NEW.id, NEW.categoria_id, v_uid) ON CONFLICT (conta_pagar_id) DO NOTHING;
  END IF;
  IF OLD.status = 'pago' AND NEW.valor > OLD.valor THEN
    RAISE EXCEPTION 'Conta paga não aumenta de valor'
      USING ERRCODE = '42501', HINT = 'Lance a diferença em outra conta.';
  END IF;
  RETURN NEW;
END
$function$;
CREATE OR REPLACE FUNCTION private.contas_pagar_reabre_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_recebedor boolean := NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id
    OR (NEW.fornecedor_id IS NULL
        AND (NEW.fornecedor_nome IS DISTINCT FROM OLD.fornecedor_nome
             OR NEW.fornecedor_documento IS DISTINCT FROM OLD.fornecedor_documento));
BEGIN
  -- Mudou só a categoria: interessa quando ela passa a ser uma das dispensadas.
  IF NOT NEW.valor > OLD.valor AND NOT v_recebedor
     AND NOT private.troca_para_dispensada(OLD.categoria_id, NEW.categoria_id) THEN
    RETURN NULL;
  END IF;
  UPDATE public.solicitacoes_aprovacao s
     SET status = 'rejeitado',
         aprovado_por = NULL,   -- ninguém recusou; quem assinou segue em aprovacao_assinaturas
         motivo_rejeicao = CASE
           WHEN NOT NEW.valor > OLD.valor
             THEN CASE WHEN v_recebedor THEN 'O fornecedor' ELSE 'A categoria' END
                  || ' da conta mudou depois do pedido de aprovação: peça nova aprovação.'
           ELSE format('O valor passou de R$ %s para R$ %s depois do pedido de aprovação: peça nova aprovação.',
                       OLD.valor, NEW.valor)
         END
   WHERE s.conta_pagar_id = NEW.id
     AND s.status IN ('pendente', 'aprovado');
  RETURN NULL;
END
$function$;

DROP TRIGGER IF EXISTS trg_contas_pagar_reabre_alcada ON public.contas_pagar;
CREATE TRIGGER trg_contas_pagar_reabre_alcada
  AFTER UPDATE ON public.contas_pagar
  FOR EACH ROW
  WHEN (OLD.status IN ('pendente', 'vencido', 'parcial')
        AND (NEW.valor > OLD.valor OR NEW.fornecedor_id IS DISTINCT FROM OLD.fornecedor_id
             OR (NEW.fornecedor_id IS NULL
                 AND (NEW.fornecedor_nome IS DISTINCT FROM OLD.fornecedor_nome
                      OR NEW.fornecedor_documento IS DISTINCT FROM OLD.fornecedor_documento
                      OR NEW.categoria_id IS DISTINCT FROM OLD.categoria_id))))
  EXECUTE FUNCTION private.contas_pagar_reabre_alcada();

-- 4. Aviso, registro e bloqueio ----------------------------------------------------------
-- Roda depois da alçada: só chega aqui o pagamento que ela aceitou.
CREATE OR REPLACE FUNCTION private.contas_pagar_fornecedor_cadastrado()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_situacao text;
BEGIN
  IF NOT private.sessao_da_api() THEN
    RETURN NULL;
  END IF;
  v_situacao := private.situacao_do_cadastro(NEW.id, NEW.fornecedor_id, NEW.categoria_id);
  IF v_situacao = 'ok' THEN
    RETURN NULL;
  END IF;
  IF v_situacao = 'bloquear' THEN
    RAISE EXCEPTION 'Pagamento exige fornecedor cadastrado'
      USING ERRCODE = '42501',
            HINT = 'Escolha o fornecedor na conta ou peça o cadastro no Singu.';
  END IF;
  INSERT INTO public.pagamentos_sem_cadastro
    (conta_pagar_id, empresa_id, situacao, sem_aprovacao, valor_pago, fornecedor_nome, fornecedor_documento, categoria_id, pago_por)
  VALUES (NEW.id, NEW.empresa_id, CASE v_situacao WHEN 'isento' THEN 'isento' ELSE 'avisado' END,
          NOT private.pagamento_na_alcada(NEW.id, COALESCE(NEW.valor_pago, NEW.valor)),
          COALESCE(NEW.valor_pago, 0), NEW.fornecedor_nome, NEW.fornecedor_documento, NEW.categoria_id, auth.uid());
  RETURN NULL;
END
$function$;
REVOKE ALL ON FUNCTION private.contas_pagar_fornecedor_cadastrado() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_contas_pagar_fornecedor_cadastrado ON public.contas_pagar;
CREATE TRIGGER trg_contas_pagar_fornecedor_cadastrado
  AFTER UPDATE OF status, valor_pago ON public.contas_pagar
  FOR EACH ROW
  WHEN (NEW.valor > 0
        AND ((NEW.status IN ('pago', 'parcial') AND OLD.status IS DISTINCT FROM NEW.status AND OLD.status IS DISTINCT FROM 'pago')
             OR COALESCE(NEW.valor_pago, 0) > COALESCE(OLD.valor_pago, 0)))
  EXECUTE FUNCTION private.contas_pagar_fornecedor_cadastrado();

-- 5. O administrador muda a lista e a chave ------------------------------------------------
CREATE OR REPLACE FUNCTION public.definir_exigencia_fornecedor(
  p_tipo text, p_ligado boolean, p_categoria_id uuid DEFAULT NULL, p_motivo text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT public.has_role(v_uid, 'admin') THEN
    RAISE EXCEPTION 'Só o administrador muda esta regra' USING ERRCODE = '42501';
  END IF;
  IF p_ligado IS NULL OR p_tipo IS NULL OR p_tipo NOT IN ('isencao', 'bloqueio')
     OR (p_tipo = 'isencao') <> (p_categoria_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Informe a categoria para a isenção, e nenhuma para o bloqueio' USING ERRCODE = '22023';
  END IF;
  IF p_categoria_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.categorias c
        WHERE c.id = p_categoria_id AND c.tipo = 'despesa' AND public.empresa_acessivel(c.empresa_id)) THEN
    RAISE EXCEPTION 'Categoria de despesa não encontrada' USING ERRCODE = 'P0002';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('exigencia_fornecedor', 0));
  IF private.exigencia_fornecedor_ligada(p_tipo, p_categoria_id) = p_ligado THEN
    RETURN false;   -- já estava assim: não cria linha de mudança
  END IF;
  INSERT INTO public.exigencia_fornecedor_registro (tipo, categoria_id, ligado, motivo, alterado_por)
  VALUES (p_tipo, p_categoria_id, p_ligado, NULLIF(btrim(p_motivo), ''), v_uid);
  RETURN true;
END
$function$;
REVOKE ALL ON FUNCTION public.definir_exigencia_fornecedor(text, boolean, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.definir_exigencia_fornecedor(text, boolean, uuid, text) TO authenticated;

-- O nome da categoria dispensada é o que a pessoa lê ao escolher: só o administrador muda.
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
$function$;
REVOKE ALL ON FUNCTION private.categoria_dispensada_so_admin() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_categoria_dispensada_so_admin ON public.categorias;
CREATE TRIGGER trg_categoria_dispensada_so_admin
  BEFORE UPDATE ON public.categorias
  FOR EACH ROW EXECUTE FUNCTION private.categoria_dispensada_so_admin();

-- 6. Escolher o fornecedor que veio do Singu ----------------------------------------------------
-- Lê o espelho que já existe (espelho_empresas, ADR-0004). `recebido` = false: a lista do
-- Singu ainda não chegou.
CREATE OR REPLACE FUNCTION public.buscar_fornecedor_do_singu(p_empresa_id uuid, p_termo text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_nome text := private.nome_normalizado(p_termo);
  v_documento text := private.documento_normalizado(p_termo);
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['admin', 'financeiro']::public.app_role[])
     OR NOT public.empresa_acessivel(p_empresa_id) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'recebido', EXISTS (SELECT 1 FROM public.espelho_empresas e
                         WHERE e.source = 'singu.companies' AND e.papel = 'fornecedor'),
    'itens', COALESCE((
      SELECT jsonb_agg(to_jsonb(i) ORDER BY i.nome)
        FROM (SELECT * FROM (
                SELECT DISTINCT ON (e.source_id) e.source_id AS singu_empresa_id, e.nome, e.cnpj_cpf AS documento,
                       e.cidade, e.estado
                  FROM public.espelho_empresas e
                 WHERE e.source = 'singu.companies' AND e.papel = 'fornecedor' AND e.ativo
                   AND ((length(v_nome) >= 2 AND private.nome_normalizado(e.nome) LIKE '%' || v_nome || '%')
                        OR (length(v_documento) >= 4 AND v_documento ~ '^[0-9]'
                            AND private.documento_normalizado(e.cnpj_cpf) LIKE v_documento || '%'))
                 ORDER BY e.source_id, e.synced_at DESC) d
               ORDER BY d.nome LIMIT 20) i), '[]'::jsonb));
END
$function$;

-- Devolve o fornecedor do Finance ligado àquela empresa do Singu. A linha daqui é só a
-- referência que a conta precisa: nome e documento vêm do Singu, nunca digitados.
CREATE OR REPLACE FUNCTION public.usar_fornecedor_do_singu(p_empresa_id uuid, p_singu_empresa_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  e public.espelho_empresas%ROWTYPE;
  v_documento text;
  v_id uuid;
BEGIN
  IF v_uid IS NULL OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[])
     OR NOT public.empresa_acessivel(p_empresa_id) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO e FROM public.espelho_empresas x
   WHERE x.source = 'singu.companies' AND x.source_id = p_singu_empresa_id AND x.papel = 'fornecedor' AND x.ativo
   ORDER BY x.synced_at DESC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fornecedor não encontrado na lista do Singu' USING ERRCODE = 'P0002';
  END IF;
  v_documento := private.documento_normalizado(e.cnpj_cpf);
  PERFORM pg_advisory_xact_lock(hashtextextended('fornecedor_singu:' || p_empresa_id, 0));

  -- O mesmo fornecedor, pelo vínculo ou pelo CNPJ. O que está na lixeira volta a valer, com o
  -- histórico dele, em vez de nascer outro.
  SELECT f.id INTO v_id FROM public.fornecedores f
   WHERE f.empresa_id = p_empresa_id
     AND (f.singu_empresa_id = p_singu_empresa_id
          OR private.chave_documento(COALESCE(f.cnpj, f.cnpj_cpf)) = private.chave_documento(e.cnpj_cpf))
   ORDER BY (f.deleted_at IS NULL) DESC, (f.singu_empresa_id = p_singu_empresa_id) DESC NULLS LAST, f.created_at
   LIMIT 1;
  IF v_id IS NOT NULL THEN
    UPDATE public.fornecedores f
       SET deleted_at = NULL,
           ativo = CASE WHEN f.deleted_at IS NULL THEN f.ativo ELSE true END,
           singu_empresa_id = COALESCE(f.singu_empresa_id, p_singu_empresa_id)
     WHERE f.id = v_id AND (f.deleted_at IS NOT NULL OR f.singu_empresa_id IS NULL);
    RETURN v_id;
  END IF;

  INSERT INTO public.fornecedores (empresa_id, user_id, razao_social, cnpj, email, telefone, cidade, estado, singu_empresa_id)
  VALUES (p_empresa_id, v_uid, e.nome, v_documento, e.email, e.telefone, e.cidade, e.estado, p_singu_empresa_id)
  RETURNING id INTO v_id;
  RETURN v_id;
END
$function$;
REVOKE ALL ON FUNCTION public.buscar_fornecedor_do_singu(uuid, text), public.usar_fornecedor_do_singu(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buscar_fornecedor_do_singu(uuid, text), public.usar_fornecedor_do_singu(uuid, uuid) TO authenticated;

-- 7. Dispensas de partida ----------------------------------------------------------------------------
-- As três categorias existem em cada empresa ativa; quem já tinha continua com a sua.
INSERT INTO public.categorias (nome, tipo, empresa_id, ativo)
SELECT n.nome, 'despesa', e.id, true
  FROM public.empresas e
 CROSS JOIN (VALUES ('Impostos e Taxas'), ('Folha de Pagamento'), ('Tarifas Bancárias')) n(nome)
 WHERE e.ativo
   AND NOT EXISTS (SELECT 1 FROM public.categorias c
                    WHERE c.empresa_id = e.id AND private.nome_normalizado(c.nome) = private.nome_normalizado(n.nome));
INSERT INTO public.exigencia_fornecedor_registro (tipo, categoria_id, ligado, motivo)
SELECT 'isencao', c.id, true, 'Regra inicial: quem recebe já é conhecido (governo, colaborador ou banco)'
  FROM public.categorias c
 WHERE c.tipo = 'despesa'
   AND private.nome_normalizado(c.nome) IN ('impostosetaxas', 'folhadepagamento', 'tarifasbancarias')
   AND NOT EXISTS (SELECT 1 FROM public.exigencia_fornecedor_registro r
                    WHERE r.tipo = 'isencao' AND r.categoria_id = c.id);
-- A tarifa bancária é a única paga sem aprovação até o limite.
INSERT INTO public.exigencia_fornecedor_registro (tipo, categoria_id, ligado, motivo)
SELECT 'sem_aprovacao', c.id, true, 'Regra inicial: o banco já debitou'
  FROM public.categorias c
 WHERE c.tipo = 'despesa' AND private.nome_normalizado(c.nome) = 'tarifasbancarias'
   AND NOT EXISTS (SELECT 1 FROM public.exigencia_fornecedor_registro r
                    WHERE r.tipo = 'sem_aprovacao' AND r.categoria_id = c.id);
