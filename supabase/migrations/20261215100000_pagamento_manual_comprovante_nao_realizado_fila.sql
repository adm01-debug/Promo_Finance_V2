-- ============================================================================
-- RB-011 — Pagamento manual só fecha com comprovante; falha fica "não
-- realizado" com motivo padronizado; fila urgente × diária.
-- (REGRAS-PAGAMENTO-FORNECEDOR B1, B3; FI-12/FI-13/FI-29)
--
-- 1. COMPROVANTE OBRIGATÓRIO — a trava mora no banco, não só na tela.
--    `registrar_pagamento_titulo` (diálogo e baixa em massa) grava uma
--    movimentação `saida` com origem 'manual'; o gatilho novo recusa essa
--    movimentação se a conta não tiver um comprovante anexado DEPOIS do último
--    pagamento manual dela (cada pagamento exige o seu comprovante; pagamento
--    parcial também). Comprovante = anexo em `anexos_financeiros` com
--    `finalidade = 'comprovante_pagamento'`, cujo arquivo existe de fato no
--    bucket `financeiro`. A finalidade só é gravada pelo servidor (edge
--    `upload-anexo`, que confere os magic bytes): `authenticated` não forja.
--    Conciliação bancária e Asaas/sistema não entram: o extrato/retorno do
--    banco é a prova (origem diferente de 'manual').
--
-- 2. NÃO REALIZADO — pagamento que falha não some: fica registrado com um dos
--    motivos padronizados (PIX com erro, boleto com erro, risco de
--    duplicidade, inconsistência, já pago). Motivo é FK para o catálogo
--    `pagamento_nao_realizado_motivos`; a RPC recusa motivo fora da lista com
--    mensagem. Uma ocorrência aberta por conta. Transferência Asaas que vira
--    FAILED abre sozinha com 'pix_erro'; conta que fica 'pago' fecha a
--    ocorrência.
--
-- 3. FILA URGENTE × DIÁRIA — `vw_contas_pagar_painel` ganha, no fim (mesmas
--    colunas e ordem de antes), `prioridade_pagamento` (a do pedido do Supply,
--    RB-009), `ordem_fila` (0 urgente em aberto, 1 diária em aberto, 2 o
--    resto) e `nao_realizado_motivo`. A tela ordena por `ordem_fila`.
--
-- NÃO entra aqui (pendência explícita na PR): caixa de entrada de boletos
-- recebidos e o ciclo das contas futuras (débito criado → boleto emitido →
-- aguardando vencimento → paga parcial → quitada).
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;

-- 1. Comprovante ----------------------------------------------------------------
ALTER TABLE public.anexos_financeiros
  ADD COLUMN IF NOT EXISTS finalidade text NOT NULL DEFAULT 'documento';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'chk_anexos_financeiros_finalidade'
       AND conrelid = 'public.anexos_financeiros'::regclass
  ) THEN
    ALTER TABLE public.anexos_financeiros
      ADD CONSTRAINT chk_anexos_financeiros_finalidade
      CHECK (finalidade IN ('documento', 'comprovante_pagamento'));
  END IF;
END
$$;

COMMENT ON COLUMN public.anexos_financeiros.finalidade IS
  'RB-011: documento (padrão) ou comprovante_pagamento. Só o servidor (upload-anexo, service_role) grava comprovante_pagamento.';

CREATE INDEX IF NOT EXISTS anexos_financeiros_comprovante_idx
  ON public.anexos_financeiros (entidade_id, created_at)
  WHERE finalidade = 'comprovante_pagamento';

-- Só o servidor marca um anexo como comprovante (a sessão de usuário tem
-- auth.uid(); service_role/cron não tem).
CREATE OR REPLACE FUNCTION private.anexo_comprovante_so_servidor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.finalidade = 'comprovante_pagamento'
     AND (TG_OP = 'INSERT' OR OLD.finalidade IS DISTINCT FROM NEW.finalidade)
     AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Comprovante de pagamento só é registrado pelo envio de arquivo (upload-anexo)'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$fn$;

DROP TRIGGER IF EXISTS trg_anexo_comprovante_so_servidor ON public.anexos_financeiros;
CREATE TRIGGER trg_anexo_comprovante_so_servidor
  BEFORE INSERT OR UPDATE OF finalidade ON public.anexos_financeiros
  FOR EACH ROW EXECUTE FUNCTION private.anexo_comprovante_so_servidor();

-- A trava: pagamento manual de conta a pagar só entra com comprovante novo.
CREATE OR REPLACE FUNCTION private.pagamento_manual_exige_comprovante()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_ultimo_pagamento timestamptz;
  v_tem_comprovante  boolean;
BEGIN
  IF NEW.tipo IS DISTINCT FROM 'saida'
     OR NEW.conta_pagar_id IS NULL
     OR NEW.origem IS DISTINCT FROM 'manual'
     OR NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Dois pagamentos simultâneos da mesma conta não gastam o mesmo comprovante.
  PERFORM pg_advisory_xact_lock(hashtextextended('comprovante_pagamento:' || NEW.conta_pagar_id::text, 0));

  SELECT max(m.created_at) INTO v_ultimo_pagamento
    FROM public.movimentacoes m
   WHERE m.conta_pagar_id = NEW.conta_pagar_id
     AND m.tipo = 'saida'
     AND m.origem = 'manual'
     AND m.deleted_at IS NULL
     AND m.id IS DISTINCT FROM NEW.id;

  SELECT EXISTS (
    SELECT 1
      FROM public.anexos_financeiros a
     WHERE a.entidade_id = NEW.conta_pagar_id
       AND a.entidade_tipo IN ('contas_pagar', 'conta_pagar')
       AND a.finalidade = 'comprovante_pagamento'
       AND a.storage_path IS NOT NULL
       AND (v_ultimo_pagamento IS NULL OR a.created_at > v_ultimo_pagamento)
       AND EXISTS (
         SELECT 1 FROM storage.objects o
          WHERE o.bucket_id = 'financeiro' AND o.name = a.storage_path
       )
  ) INTO v_tem_comprovante;

  IF NOT v_tem_comprovante THEN
    RAISE EXCEPTION 'Pagamento manual só fecha com comprovante: anexe o comprovante deste pagamento (PDF ou imagem) à conta e registre de novo'
      USING ERRCODE = '23514',
            HINT = 'Cada pagamento manual, inclusive parcial, exige um comprovante anexado depois do pagamento anterior. Se o pagamento não saiu, registre como "não realizado" com o motivo.';
  END IF;
  RETURN NEW;
END
$fn$;

DROP TRIGGER IF EXISTS trg_pagamento_manual_exige_comprovante ON public.movimentacoes;
CREATE TRIGGER trg_pagamento_manual_exige_comprovante
  BEFORE INSERT OR UPDATE OF conta_pagar_id, tipo, origem, deleted_at ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION private.pagamento_manual_exige_comprovante();

-- 2. Pagamento não realizado ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pagamento_nao_realizado_motivos (
  codigo text PRIMARY KEY CHECK (codigo ~ '^[a-z_]+$'),
  rotulo text NOT NULL,
  ordem  smallint NOT NULL UNIQUE
);

INSERT INTO public.pagamento_nao_realizado_motivos (codigo, rotulo, ordem) VALUES
  ('pix_erro',          'PIX com erro',                 1),
  ('boleto_erro',       'Boleto com erro',              2),
  ('risco_duplicidade', 'Risco de pagamento duplicado', 3),
  ('inconsistencia',    'Inconsistência nos dados',     4),
  ('ja_pago',           'Já foi pago',                  5)
ON CONFLICT (codigo) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.pagamentos_nao_realizados (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conta_pagar_id uuid NOT NULL REFERENCES public.contas_pagar (id),
  empresa_id     uuid NOT NULL REFERENCES public.empresas (id),
  motivo         text NOT NULL REFERENCES public.pagamento_nao_realizado_motivos (codigo),
  detalhe        text,
  -- NULL = registrado pelo sistema (ex.: transferência Asaas FAILED).
  registrado_por uuid,
  registrado_em  timestamptz NOT NULL DEFAULT now(),
  resolvido_em   timestamptz,
  resolvido_por  uuid,
  resolucao      text,
  CONSTRAINT pagamentos_nao_realizados_resolucao_coerente
    CHECK ((resolvido_em IS NULL) = (resolucao IS NULL))
);

COMMENT ON TABLE public.pagamentos_nao_realizados IS
  'RB-011: pagamento que falhou ou foi barrado, com motivo padronizado. Uma ocorrência aberta (resolvido_em nulo) por conta.';

-- Uma ocorrência aberta por conta.
CREATE UNIQUE INDEX IF NOT EXISTS pagamentos_nao_realizados_aberto_idx
  ON public.pagamentos_nao_realizados (conta_pagar_id) WHERE resolvido_em IS NULL;
CREATE INDEX IF NOT EXISTS pagamentos_nao_realizados_empresa_idx
  ON public.pagamentos_nao_realizados (empresa_id);
CREATE INDEX IF NOT EXISTS pagamentos_nao_realizados_motivo_idx
  ON public.pagamentos_nao_realizados (motivo);

ALTER TABLE public.pagamento_nao_realizado_motivos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagamentos_nao_realizados       ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.pagamento_nao_realizado_motivos, public.pagamentos_nao_realizados
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pagamento_nao_realizado_motivos, public.pagamentos_nao_realizados TO service_role;
-- O app só lê; registrar e resolver passam pelas RPCs abaixo.
GRANT SELECT ON public.pagamento_nao_realizado_motivos, public.pagamentos_nao_realizados TO authenticated;

DROP POLICY IF EXISTS pagamento_nao_realizado_motivos_select ON public.pagamento_nao_realizado_motivos;
CREATE POLICY pagamento_nao_realizado_motivos_select ON public.pagamento_nao_realizado_motivos
  FOR SELECT TO authenticated
  USING (public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[]));

DROP POLICY IF EXISTS pagamentos_nao_realizados_select ON public.pagamentos_nao_realizados;
CREATE POLICY pagamentos_nao_realizados_select ON public.pagamentos_nao_realizados
  FOR SELECT TO authenticated
  USING (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin', 'financeiro']::public.app_role[])
    AND public.empresa_acessivel(empresa_id)
  );

CREATE OR REPLACE FUNCTION public.registrar_pagamento_nao_realizado(
  p_conta_pagar_id uuid,
  p_motivo text,
  p_detalhe text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid     uuid := auth.uid();
  v_empresa uuid;
  v_status  text;
  v_id      uuid;
BEGIN
  IF v_uid IS NULL
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Sem permissão para registrar pagamento não realizado' USING ERRCODE = '42501';
  END IF;

  SELECT c.empresa_id, c.status::text INTO v_empresa, v_status
    FROM public.contas_pagar c
   WHERE c.id = p_conta_pagar_id AND c.deleted_at IS NULL;
  IF v_empresa IS NULL OR NOT public.empresa_acessivel(v_empresa) THEN
    RAISE EXCEPTION 'Conta a pagar não encontrada' USING ERRCODE = 'P0002';
  END IF;
  IF v_status = 'cancelado' THEN
    RAISE EXCEPTION 'Conta cancelada não tem pagamento a realizar' USING ERRCODE = '22023';
  END IF;

  IF p_motivo IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.pagamento_nao_realizado_motivos m WHERE m.codigo = p_motivo
  ) THEN
    RAISE EXCEPTION 'Pagamento não realizado exige um dos motivos: %',
      (SELECT string_agg(m.codigo, ', ' ORDER BY m.ordem) FROM public.pagamento_nao_realizado_motivos m)
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.pagamentos_nao_realizados n
     WHERE n.conta_pagar_id = p_conta_pagar_id AND n.resolvido_em IS NULL
  ) THEN
    RAISE EXCEPTION 'Esta conta já tem um pagamento não realizado em aberto' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.pagamentos_nao_realizados
    (conta_pagar_id, empresa_id, motivo, detalhe, registrado_por)
  VALUES
    (p_conta_pagar_id, v_empresa, p_motivo, NULLIF(btrim(COALESCE(p_detalhe, '')), ''), v_uid)
  RETURNING id INTO v_id;
  RETURN v_id;
END
$fn$;

CREATE OR REPLACE FUNCTION public.resolver_pagamento_nao_realizado(
  p_id uuid,
  p_resolucao text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_uid     uuid := auth.uid();
  v_empresa uuid;
BEGIN
  IF v_uid IS NULL
     OR NOT public.has_any_role(v_uid, ARRAY['admin', 'financeiro']::public.app_role[]) THEN
    RAISE EXCEPTION 'Sem permissão para resolver pagamento não realizado' USING ERRCODE = '42501';
  END IF;
  IF NULLIF(btrim(COALESCE(p_resolucao, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Informe como o pagamento foi resolvido' USING ERRCODE = '22023';
  END IF;

  SELECT n.empresa_id INTO v_empresa
    FROM public.pagamentos_nao_realizados n
   WHERE n.id = p_id AND n.resolvido_em IS NULL;
  IF v_empresa IS NULL OR NOT public.empresa_acessivel(v_empresa) THEN
    RAISE EXCEPTION 'Ocorrência não encontrada ou já resolvida' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.pagamentos_nao_realizados
     SET resolvido_em = now(), resolvido_por = v_uid, resolucao = btrim(p_resolucao)
   WHERE id = p_id;
END
$fn$;

-- Transferência Asaas que vira FAILED abre a ocorrência sozinha (pix_erro).
CREATE OR REPLACE FUNCTION private.transferencia_falha_abre_nao_realizado()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_empresa uuid;
BEGIN
  IF NEW.conta_pagar_id IS NULL OR NEW.status IS DISTINCT FROM 'FAILED'
     OR OLD.status IS NOT DISTINCT FROM 'FAILED' THEN
    RETURN NEW;
  END IF;
  SELECT c.empresa_id INTO v_empresa
    FROM public.contas_pagar c WHERE c.id = NEW.conta_pagar_id;
  IF v_empresa IS NULL THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.pagamentos_nao_realizados (conta_pagar_id, empresa_id, motivo, detalhe)
  VALUES (NEW.conta_pagar_id, v_empresa, 'pix_erro',
          'Transferência PIX ' || COALESCE(NEW.asaas_id, NEW.id::text) || ' retornou FAILED')
  ON CONFLICT (conta_pagar_id) WHERE resolvido_em IS NULL DO NOTHING;
  RETURN NEW;
END
$fn$;

DROP TRIGGER IF EXISTS trg_transferencia_falha_nao_realizado ON public.asaas_transfers;
CREATE TRIGGER trg_transferencia_falha_nao_realizado
  AFTER UPDATE OF status ON public.asaas_transfers
  FOR EACH ROW EXECUTE FUNCTION private.transferencia_falha_abre_nao_realizado();

-- Conta que fecha como 'pago' resolve a ocorrência aberta.
CREATE OR REPLACE FUNCTION private.conta_paga_resolve_nao_realizado()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  UPDATE public.pagamentos_nao_realizados
     SET resolvido_em = now(), resolucao = 'conta paga'
   WHERE conta_pagar_id = NEW.id AND resolvido_em IS NULL AND motivo <> 'ja_pago';
  RETURN NEW;
END
$fn$;

DROP TRIGGER IF EXISTS trg_conta_paga_resolve_nao_realizado ON public.contas_pagar;
CREATE TRIGGER trg_conta_paga_resolve_nao_realizado
  AFTER UPDATE OF status ON public.contas_pagar
  FOR EACH ROW
  WHEN (NEW.status::text = 'pago' AND OLD.status::text IS DISTINCT FROM 'pago')
  EXECUTE FUNCTION private.conta_paga_resolve_nao_realizado();

-- 3. Fila urgente × diária no painel ------------------------------------------------------
-- Definição de 20261210090000_soft_delete_titulos_views.sql + 3 colunas no FIM
-- (CREATE OR REPLACE VIEW só aceita acréscimo no fim).
CREATE OR REPLACE VIEW public.vw_contas_pagar_painel
WITH (security_invoker = 'on') AS
 SELECT cp.id,
    cp.descricao,
    cp.valor,
    cp.data_vencimento,
    cp.data_pagamento,
    cp.status,
    cp.fornecedor_id,
    cp.user_id,
    cp.created_at,
    cp.updated_at,
    cp.empresa_id,
    cp.categoria_id,
    cp.centro_custo_id,
    cp.forma_pagamento,
    cp.conta_bancaria_id,
    cp.numero_documento,
    cp.observacoes,
    cp.valor_pago,
    cp.juros,
    cp.multa,
    cp.desconto,
    cp.recorrente,
    cp.parcela_atual,
    cp.total_parcelas,
    cp.anexo_url,
    cp.metadata,
    cp.categoria,
    cp.fornecedor_nome,
    cp.categoria_nome,
    cp.centro_resultado,
    cp.aprovado_por,
    cp.tipo_cobranca,
    f.razao_social AS fornecedor_razao_social,
    f.nome_fantasia AS fornecedor_nome_fantasia,
    COALESCE(cp.fornecedor_nome, f.razao_social::text, 'Fornecedor não identificado'::text) AS fornecedor_nome_display,
    cc.nome AS centro_custo_nome,
    cb.banco AS conta_bancaria_nome,
    psp.prioridade AS prioridade_pagamento,
    CASE
      WHEN cp.status::text IN ('pago', 'cancelado') THEN 2
      WHEN psp.prioridade = 'urgente' THEN 0
      WHEN psp.prioridade = 'diaria' THEN 1
      ELSE 2
    END::smallint AS ordem_fila,
    nr.motivo AS nao_realizado_motivo
   FROM contas_pagar cp
     LEFT JOIN fornecedores f ON cp.fornecedor_id = f.id
     LEFT JOIN centros_custo cc ON cp.centro_custo_id = cc.id
     LEFT JOIN contas_bancarias cb ON cp.conta_bancaria_id = cb.id
     LEFT JOIN pagamento_solicitado_parcelas psp ON psp.conta_pagar_id = cp.id
     LEFT JOIN pagamentos_nao_realizados nr
       ON nr.conta_pagar_id = cp.id AND nr.resolvido_em IS NULL
  WHERE cp.deleted_at IS NULL;

COMMENT ON VIEW public.vw_contas_pagar_painel IS
  'Painel de contas a pagar. Exclui títulos com deleted_at (D1-CP-08). RB-011: prioridade_pagamento (urgente/diaria, do pedido do Supply), ordem_fila (0 urgente em aberto, 1 diária em aberto, 2 o resto) e nao_realizado_motivo (ocorrência aberta).';

-- 4. Privilégios das funções -------------------------------------------------------------
REVOKE ALL ON FUNCTION private.anexo_comprovante_so_servidor() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.pagamento_manual_exige_comprovante() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.transferencia_falha_abre_nao_realizado() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.conta_paga_resolve_nao_realizado() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_pagamento_nao_realizado(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.resolver_pagamento_nao_realizado(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_pagamento_nao_realizado(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.resolver_pagamento_nao_realizado(uuid, text) TO authenticated, service_role;
