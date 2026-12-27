-- Cancelar transferência entre contas: uma pessoa pede, outra confirma, e nada é apagado (E708).
--
-- O cancelamento apagava os lançamentos do caixa. Agora entra o par contrário e os originais ficam.
-- O lançamento contrário e a proteção vieram do trabalho da PR #1453.
-- Transferência para fora da empresa não se cancela por aqui: o dinheiro saiu, e a volta é uma entrada.

-- 1. O pedido -------------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transferencias_canceladas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transferencia_id uuid NOT NULL REFERENCES public.transferencias(id) ON DELETE RESTRICT,
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE CASCADE,
  valor numeric NOT NULL,
  motivo text NOT NULL CHECK (length(btrim(motivo)) >= 5),
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'confirmado', 'recusado', 'cancelado')),
  pedido_por uuid NOT NULL,
  pedido_em timestamptz NOT NULL DEFAULT now(),
  decidido_por uuid,
  decidido_em timestamptz,
  motivo_decisao text,
  CHECK ((status = 'pendente') = (decidido_em IS NULL))
);
COMMENT ON TABLE public.transferencias_canceladas IS 'Pedidos para cancelar transferência entre contas. Quem pede não confirma.';
CREATE UNIQUE INDEX IF NOT EXISTS transferencias_canceladas_uma ON public.transferencias_canceladas (transferencia_id) WHERE status IN ('pendente', 'confirmado');
CREATE INDEX IF NOT EXISTS transferencias_canceladas_transferencia ON public.transferencias_canceladas (transferencia_id);
CREATE INDEX IF NOT EXISTS transferencias_canceladas_empresa ON public.transferencias_canceladas (empresa_id, status, pedido_em DESC);
ALTER TABLE public.transferencias_canceladas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transferencias_canceladas FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.transferencias_canceladas TO authenticated;
GRANT ALL ON public.transferencias_canceladas TO service_role;
DROP POLICY IF EXISTS transferencias_canceladas_ler ON public.transferencias_canceladas;
CREATE POLICY transferencias_canceladas_ler ON public.transferencias_canceladas FOR SELECT TO authenticated
  USING (public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[]) AND public.empresa_acessivel(empresa_id));

CREATE OR REPLACE FUNCTION private.impedimento_cancelar_transferencia(p_transferencia_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN t.status = 'cancelado' THEN 'Esta transferência já foi cancelada.'
    WHEN t.conta_destino_id IS NULL THEN 'O dinheiro saiu para fora da empresa. Registre a entrada quando ele voltar.'
    WHEN (SELECT count(*) FROM public.movimentacoes m
           WHERE m.transferencia_id = t.id AND m.deleted_at IS NULL AND m.estorno_de IS NULL) <> 2
      THEN 'Esta transferência não tem os dois lançamentos no caixa. Fale com o administrador antes de cancelar.'
    WHEN EXISTS (SELECT 1 FROM public.fechamentos_tributarios f
                  WHERE f.empresa_id = t.empresa_id AND f.status = 'fechado'
                    AND (f.ano, f.mes) = (SELECT extract(year FROM h.dia)::int, extract(month FROM h.dia)::int
                                            FROM (SELECT GREATEST((now() AT TIME ZONE 'America/Sao_Paulo')::date, t.data_transferencia) AS dia) h))
      THEN 'O mês do cancelamento está fechado. Reabra em Tributário > Fechamento Mensal.'
  END
    FROM public.transferencias t WHERE t.id = p_transferencia_id
$function$;
REVOKE ALL ON FUNCTION private.impedimento_cancelar_transferencia(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.pedir_cancelar_transferencia(p_transferencia_id uuid, p_motivo text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  t public.transferencias%ROWTYPE;
  v_impede text;
  v_id uuid;
BEGIN
  SELECT * INTO t FROM public.transferencias x WHERE x.id = p_transferencia_id FOR UPDATE;
  IF v_uid IS NULL OR t.id IS NULL OR NOT public.empresa_acessivel(t.empresa_id)
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Transferência não encontrada' USING ERRCODE = '42501';
  END IF;
  v_impede := private.impedimento_cancelar_transferencia(t.id);
  IF v_impede IS NOT NULL THEN
    RAISE EXCEPTION '%', v_impede USING ERRCODE = '22023';
  END IF;
  IF length(btrim(COALESCE(p_motivo, ''))) < 5 THEN
    RAISE EXCEPTION 'Escreva o motivo' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.transferencias_canceladas (transferencia_id, empresa_id, valor, motivo, pedido_por)
  VALUES (t.id, t.empresa_id, t.valor, btrim(p_motivo), v_uid)
  ON CONFLICT DO NOTHING RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Já existe um pedido para cancelar esta transferência' USING ERRCODE = '23505';
  END IF;
  RETURN v_id;
END
$function$;

CREATE OR REPLACE FUNCTION public.decidir_cancelar_transferencia(p_pedido_id uuid, p_confirmar boolean, p_motivo text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  p public.transferencias_canceladas%ROWTYPE;
  t public.transferencias%ROWTYPE;
  v_impede text;
  v_status text;
BEGIN
  SELECT * INTO p FROM public.transferencias_canceladas x WHERE x.id = p_pedido_id FOR UPDATE;
  IF v_uid IS NULL OR p.id IS NULL OR NOT public.empresa_acessivel(p.empresa_id)
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Pedido não encontrado' USING ERRCODE = '42501';
  END IF;
  IF p.status <> 'pendente' THEN
    RAISE EXCEPTION 'Este pedido já foi decidido' USING ERRCODE = '22023', DETAIL = p.status;
  END IF;
  SELECT * INTO t FROM public.transferencias x WHERE x.id = p.transferencia_id FOR UPDATE;

  IF v_uid = p.pedido_por THEN
    IF p_confirmar IS TRUE THEN
      RAISE EXCEPTION 'Quem pediu não confirma' USING ERRCODE = '42501';
    END IF;
    v_status := 'cancelado';
  ELSE
    IF v_uid = t.user_id THEN
      RAISE EXCEPTION 'Quem fez a transferência não confirma' USING ERRCODE = '42501';
    END IF;
    -- A mesma alçada de pagar. Sem saber quem fez a transferência, só acima do analista.
    IF NOT private.aprovador_na_alcada(v_uid, GREATEST(t.valor, CASE WHEN t.user_id IS NULL THEN private.alcada_limite_analista() + 0.01 END)) THEN
      RAISE EXCEPTION 'alcada_insuficiente' USING ERRCODE = '42501',
        DETAIL = format('Até R$ %s decide o analista financeiro; acima, a Diretora Financeira ou um sócio.', private.alcada_limite_analista());
    END IF;
    IF p_confirmar IS TRUE THEN
      v_impede := private.impedimento_cancelar_transferencia(t.id);
      IF v_impede IS NOT NULL THEN
        RAISE EXCEPTION '%', v_impede USING ERRCODE = '22023';
      END IF;
      UPDATE public.transferencias SET status = 'cancelado', cancelado_em = now() WHERE id = t.id;
      v_status := 'confirmado';
    ELSE
      IF length(btrim(COALESCE(p_motivo, ''))) < 5 THEN
        RAISE EXCEPTION 'Escreva o motivo da recusa' USING ERRCODE = '22023';
      END IF;
      v_status := 'recusado';
    END IF;
  END IF;

  UPDATE public.transferencias_canceladas
     SET status = v_status, decidido_por = v_uid, decidido_em = now(), motivo_decisao = NULLIF(btrim(p_motivo), '')
   WHERE id = p.id;
  RETURN jsonb_build_object('status', v_status);
END
$function$;
REVOKE ALL ON FUNCTION public.pedir_cancelar_transferencia(uuid, text), public.decidir_cancelar_transferencia(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pedir_cancelar_transferencia(uuid, text), public.decidir_cancelar_transferencia(uuid, boolean, text) TO authenticated;

-- 2. O par contrário no lugar de apagar ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_transferencia_movimentacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_mov_saida_id UUID;
  v_origem UUID;
  v_destino UUID;
  v_autor UUID;
BEGIN
  -- leituras defensivas via to_jsonb: funcionam com ou sem as colunas
  -- legadas/renomeadas no banco de destino.
  v_origem := COALESCE(
    NEW.conta_origem_id,
    (to_jsonb(NEW) ->> 'conta_bancaria_id')::uuid
  );
  v_destino := NEW.conta_destino_id;
  v_autor := COALESCE(
    (to_jsonb(NEW) ->> 'created_by')::uuid,
    (to_jsonb(NEW) ->> 'user_id')::uuid
  );

  -- 'concluido' cobre o estado de drift do schema alternativo.
  IF TG_OP = 'INSERT' AND NEW.status IN ('realizado', 'concluido') THEN
    -- Defesa cross-tenant: a policy de INSERT em transferencias valida só o
    -- papel do usuário; sem esta checagem um cliente poderia apontar
    -- conta_origem_id/conta_destino_id de OUTRA empresa e o gatilho
    -- SECURITY DEFINER mexeria no saldo dela ignorando a RLS.
    IF v_origem IS NULL
       OR NOT EXISTS (
         SELECT 1 FROM contas_bancarias cb
         WHERE cb.id = v_origem AND cb.empresa_id IS NOT DISTINCT FROM NEW.empresa_id
       )
    THEN
      RAISE EXCEPTION 'conta de origem deve pertencer à mesma empresa da transferência';
    END IF;

    -- Saídas externas (pix/ted/boleto_pagamento) usam favorecido externo e
    -- deixam conta_destino_id NULL — a tabela os representa com destino
    -- opcional. O destino interno só é validado quando informado;
    -- exigi-lo abortaria toda transferência externa, que antes criava
    -- apenas a movimentação de saída.
    IF v_destino IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM contas_bancarias cb
         WHERE cb.id = v_destino AND cb.empresa_id IS NOT DISTINCT FROM NEW.empresa_id
       )
    THEN
      RAISE EXCEPTION 'conta de destino deve pertencer à mesma empresa da transferência';
    END IF;

    -- Defesa cross-tenant 2: o próprio empresa_id é forjável — a policy de
    -- INSERT valida só papel. Quando a chamada é de usuário autenticado
    -- (PostgREST), exige que a empresa seja acessível a ele OU que ele seja
    -- admin global (mesma exceção da policy "Empresa-based access" de
    -- transferencias). Service role / migrations (auth.uid() IS NULL) não
    -- passam por essa porta e seguem livres.
    IF auth.uid() IS NOT NULL
       AND to_regprocedure('public.empresa_acessivel(uuid)') IS NOT NULL
       AND NOT public.empresa_acessivel(NEW.empresa_id)
       AND NOT (
         to_regprocedure('public.has_role(uuid,app_role)') IS NOT NULL
         AND public.has_role(auth.uid(), 'admin'::app_role)
       )
    THEN
      RAISE EXCEPTION 'empresa_id deve pertencer a uma empresa acessível ao usuário';
    END IF;

    -- destino NULL = saída para favorecido externo: marcador próprio para
    -- não sumir dos totais nem do razão (ver seção 5).
    INSERT INTO movimentacoes (empresa_id, conta_bancaria_id, tipo, descricao, valor, data_movimentacao, transferencia_id, created_by, origem)
    VALUES (NEW.empresa_id, v_origem, 'saida', NEW.descricao, NEW.valor, NEW.data_transferencia, NEW.id, v_autor,
            CASE WHEN v_destino IS NULL THEN 'transferencia_externa' ELSE 'transferencia' END)
    RETURNING id INTO v_mov_saida_id;

    -- Destino interno ausente = saída externa (pix/ted/boleto_pagamento):
    -- só a saída é gravada, como no regime anterior.
    IF v_destino IS NOT NULL THEN
      INSERT INTO movimentacoes (empresa_id, conta_bancaria_id, tipo, descricao, valor, data_movimentacao, transferencia_id, created_by, origem)
      VALUES (NEW.empresa_id, v_destino, 'entrada', NEW.descricao, NEW.valor, NEW.data_transferencia, NEW.id, v_autor, 'transferencia');
    END IF;

    UPDATE transferencias SET movimentacao_id = v_mov_saida_id WHERE id = NEW.id;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status = 'cancelado' AND OLD.status IN ('realizado', 'concluido') THEN
    -- O par contrário devolve o saldo (fn_saldo_movimentacao), e os originais ficam no caixa. Data: hoje em
    -- São Paulo, sem hora como os originais, e nunca antes deles.
    INSERT INTO movimentacoes (empresa_id, conta_bancaria_id, tipo, descricao, valor, data_movimentacao, transferencia_id, created_by, origem, estorno_de, categoria_id, centro_custo_id)
    SELECT m.empresa_id, m.conta_bancaria_id, CASE m.tipo WHEN 'saida' THEN 'entrada' ELSE 'saida' END,
           left('Estorno: ' || COALESCE(m.descricao, 'transferência'), 255), m.valor,
           GREATEST((now() AT TIME ZONE 'America/Sao_Paulo')::date::timestamptz, m.data_movimentacao),
           NEW.id, COALESCE(auth.uid(), v_autor), m.origem, m.id, m.categoria_id, m.centro_custo_id
      FROM movimentacoes m
     WHERE m.transferencia_id = NEW.id AND m.deleted_at IS NULL AND m.estorno_de IS NULL
       AND NOT EXISTS (SELECT 1 FROM movimentacoes e WHERE e.estorno_de = m.id);
  END IF;

  RETURN NEW;
END;
$function$;

-- 3. Transferência e seus lançamentos não mudam por fora ------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.transferencia_protegida()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status = 'cancelado' AND NEW.status <> 'cancelado' THEN
    RAISE EXCEPTION 'Transferência cancelada não volta: faça outra' USING ERRCODE = '42501';
  END IF;
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Transferência não se exclui: peça o cancelamento' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := COALESCE((SELECT auth.uid()), NEW.user_id);   -- quem fez é quem está logado
    RETURN NEW;
  END IF;
  IF (NEW.status, NEW.valor, NEW.empresa_id, NEW.conta_origem_id, NEW.conta_destino_id, NEW.data_transferencia, NEW.user_id, NEW.cancelado_em, NEW.movimentacao_id)
     IS DISTINCT FROM (OLD.status, OLD.valor, OLD.empresa_id, OLD.conta_origem_id, OLD.conta_destino_id, OLD.data_transferencia, OLD.user_id, OLD.cancelado_em, OLD.movimentacao_id) THEN
    RAISE EXCEPTION 'Transferência feita não muda: peça o cancelamento' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$;
DROP TRIGGER IF EXISTS trg_transferencia_protegida ON public.transferencias;
CREATE TRIGGER trg_transferencia_protegida BEFORE INSERT OR UPDATE OR DELETE ON public.transferencias
  FOR EACH ROW EXECUTE FUNCTION private.transferencia_protegida();

-- Descrição, categoria, centro de custo e observações do lançamento continuam editáveis.
CREATE OR REPLACE FUNCTION private.movimentacao_de_transferencia_protegida()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF current_user IN ('anon', 'authenticated', 'service_role') AND OLD.transferencia_id IS NOT NULL THEN
    RAISE EXCEPTION 'Lançamento de transferência não muda nem se exclui: peça o cancelamento da transferência' USING ERRCODE = '42501';
  END IF;
  RETURN COALESCE(NEW, OLD);
END
$function$;
DROP TRIGGER IF EXISTS trg_movimentacao_transferencia_protegida ON public.movimentacoes;
CREATE TRIGGER trg_movimentacao_transferencia_protegida
  BEFORE DELETE OR UPDATE OF empresa_id, conta_bancaria_id, tipo, valor, data_movimentacao, deleted_at,
    conta_pagar_id, conta_receber_id, transferencia_id, origem, estorno_de, created_by ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION private.movimentacao_de_transferencia_protegida();
REVOKE ALL ON FUNCTION private.transferencia_protegida(), private.movimentacao_de_transferencia_protegida() FROM PUBLIC, anon, authenticated;
REVOKE DELETE ON public.transferencias FROM anon, authenticated;
