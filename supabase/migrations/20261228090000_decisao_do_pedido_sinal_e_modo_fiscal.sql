-- Decisão do pedido pelo Financeiro: sinal, modo fiscal e margem.
--
-- Decisões do dono:
--   14/12/2026 (DD-28)  sinal do cliente novo não tem percentual fixo: o Financeiro
--                       define caso a caso na análise e o campo é obrigatório.
--   15/12/2026 (28)     modo fiscal é POR PEDIDO: o Financeiro define na análise,
--                       em conjunto com o vendedor, e fica registrado no pedido.
--   15/12/2026 (12)     margem abaixo de 2x com aprovação do Coordenador Comercial:
--                       o Financeiro vê o motivo e AINDA PODE recusar.
--
-- A regra vive no banco (gatilho), não só na tela: quem grava é a edge function
-- `credito-analise` com service_role, e nem ela aprova sem os campos.
-- Nenhum percentual é sugerido ou calculado aqui.

ALTER TABLE public.analises_credito
  ADD COLUMN IF NOT EXISTS cliente_novo boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sinal_percentual numeric(5,2),
  ADD COLUMN IF NOT EXISTS modo_fiscal text,
  ADD COLUMN IF NOT EXISTS modo_fiscal_sugerido text,
  ADD COLUMN IF NOT EXISTS modo_fiscal_alinhado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS modo_fiscal_versao integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS modo_fiscal_callback_status text NOT NULL DEFAULT 'nao_aplicavel',
  ADD COLUMN IF NOT EXISTS modo_fiscal_callback_erro text,
  ADD COLUMN IF NOT EXISTS margem_multiplo_custo numeric(10,4),
  ADD COLUMN IF NOT EXISTS margem_abaixo_de_2x boolean,
  ADD COLUMN IF NOT EXISTS aprovacao_comercial jsonb,
  ADD COLUMN IF NOT EXISTS motivo_recusa text;

ALTER TABLE public.analises_credito
  DROP CONSTRAINT IF EXISTS analises_credito_sinal_percentual_check,
  ADD CONSTRAINT analises_credito_sinal_percentual_check
    CHECK (sinal_percentual IS NULL OR (sinal_percentual > 0 AND sinal_percentual <= 100)),
  DROP CONSTRAINT IF EXISTS analises_credito_modo_fiscal_check,
  ADD CONSTRAINT analises_credito_modo_fiscal_check
    CHECK (modo_fiscal IS NULL
           OR modo_fiscal = ANY (ARRAY['remessa_e_venda_apos_entrega', 'venda_na_saida']::text[])),
  DROP CONSTRAINT IF EXISTS analises_credito_modo_fiscal_sugerido_check,
  ADD CONSTRAINT analises_credito_modo_fiscal_sugerido_check
    CHECK (modo_fiscal_sugerido IS NULL
           OR modo_fiscal_sugerido = ANY (ARRAY['remessa_e_venda_apos_entrega', 'venda_na_saida']::text[])),
  DROP CONSTRAINT IF EXISTS analises_credito_modo_fiscal_callback_check,
  ADD CONSTRAINT analises_credito_modo_fiscal_callback_check
    CHECK (modo_fiscal_callback_status = ANY (ARRAY['nao_aplicavel', 'pendente', 'enviado', 'falhou']::text[])),
  DROP CONSTRAINT IF EXISTS analises_credito_motivo_recusa_check,
  ADD CONSTRAINT analises_credito_motivo_recusa_check
    CHECK (motivo_recusa IS NULL
           OR motivo_recusa = ANY (ARRAY['credito', 'margem', 'outro']::text[]));

COMMENT ON COLUMN public.analises_credito.cliente_novo IS
  'Cliente novo exige sinal definido pelo Financeiro. Padrão true: sem informação do Champions, o campo é cobrado.';
COMMENT ON COLUMN public.analises_credito.sinal_percentual IS
  'Percentual de sinal definido caso a caso pelo Financeiro (DD-28). Nunca sugerido nem calculado pelo sistema.';
COMMENT ON COLUMN public.analises_credito.modo_fiscal IS
  'remessa_e_venda_apos_entrega | venda_na_saida. Definido por pedido pelo Financeiro com o vendedor.';
COMMENT ON COLUMN public.analises_credito.modo_fiscal_alinhado IS
  'O analista confirmou que combinou o modo fiscal com o vendedor.';
COMMENT ON COLUMN public.analises_credito.aprovacao_comercial IS
  'Aprovação do Coordenador Comercial para margem abaixo de 2x, com o motivo. Informa a decisão; não a substitui.';

-- Histórico: só inserção, inclusive para o service_role.
CREATE TABLE IF NOT EXISTS public.analises_credito_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analise_id uuid NOT NULL REFERENCES public.analises_credito(id) ON DELETE RESTRICT,
  acao text NOT NULL
    CHECK (acao = ANY (ARRAY['aprovado', 'reprovado', 'reaberto', 'modo_fiscal_alterado']::text[])),
  sinal_percentual numeric(5,2),
  modo_fiscal_anterior text,
  modo_fiscal text,
  motivo_recusa text,
  motivo text,
  usuario_id uuid,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_analises_credito_historico_analise
  ON public.analises_credito_historico (analise_id, criado_em);

ALTER TABLE public.analises_credito_historico ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.analises_credito_historico FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.analises_credito_historico TO authenticated, service_role;

DROP POLICY IF EXISTS analises_credito_historico_leitura_financeiro ON public.analises_credito_historico;
CREATE POLICY analises_credito_historico_leitura_financeiro ON public.analises_credito_historico
  FOR SELECT TO authenticated
  USING (
    public.has_any_role((SELECT auth.uid()), ARRAY['admin'::public.app_role, 'financeiro'::public.app_role])
    AND EXISTS (
      SELECT 1 FROM public.analises_credito a
       WHERE a.id = analises_credito_historico.analise_id
         AND public.empresa_acessivel(a.empresa_id)
    )
  );

-- Campos obrigatórios na decisão.
CREATE OR REPLACE FUNCTION private.analises_credito_exige_campos()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_status_antes text := CASE WHEN TG_OP = 'UPDATE' THEN OLD.status END;
BEGIN
  IF NEW.status = 'aprovado' AND v_status_antes IS DISTINCT FROM 'aprovado' THEN
    IF NEW.cliente_novo AND NEW.sinal_percentual IS NULL THEN
      RAISE EXCEPTION 'sinal_obrigatorio' USING ERRCODE = '23514',
        DETAIL = 'Cliente novo só é aprovado com o percentual de sinal definido pelo Financeiro.';
    END IF;
    IF NEW.modo_fiscal IS NULL THEN
      RAISE EXCEPTION 'modo_fiscal_obrigatorio' USING ERRCODE = '23514',
        DETAIL = 'O pedido só é aprovado com o modo fiscal definido pelo Financeiro.';
    END IF;
    IF NOT NEW.modo_fiscal_alinhado THEN
      RAISE EXCEPTION 'modo_fiscal_sem_alinhamento' USING ERRCODE = '23514',
        DETAIL = 'O modo fiscal é definido em conjunto com o vendedor: confirme o alinhamento.';
    END IF;
    NEW.motivo_recusa := NULL;
    NEW.modo_fiscal_versao := NEW.modo_fiscal_versao + 1;
  ELSIF NEW.status = 'reprovado' AND v_status_antes IS DISTINCT FROM 'reprovado' THEN
    IF NEW.motivo_recusa IS NULL THEN
      RAISE EXCEPTION 'motivo_recusa_obrigatorio' USING ERRCODE = '23514';
    END IF;
    IF btrim(COALESCE(NEW.parecer, '')) = '' THEN
      RAISE EXCEPTION 'parecer_obrigatorio' USING ERRCODE = '23514',
        DETAIL = 'A recusa precisa do motivo escrito para o vendedor.';
    END IF;
    NEW.sinal_percentual := NULL;
    NEW.modo_fiscal := NULL;
    NEW.modo_fiscal_alinhado := false;
  ELSIF NEW.status = 'aprovado' THEN
    IF NEW.sinal_percentual IS DISTINCT FROM OLD.sinal_percentual THEN
      RAISE EXCEPTION 'sinal_ja_decidido' USING ERRCODE = '23514';
    END IF;
    IF NEW.modo_fiscal IS DISTINCT FROM OLD.modo_fiscal
       AND current_setting('app.modo_fiscal_rpc', true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'modo_fiscal_so_por_alteracao_registrada' USING ERRCODE = '23514',
        HINT = 'Use alterar_modo_fiscal_pedido, que exige motivo e grava o histórico.';
    END IF;
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION private.analises_credito_exige_campos() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_analises_credito_exige_campos ON public.analises_credito;
CREATE TRIGGER trg_analises_credito_exige_campos
  BEFORE INSERT OR UPDATE ON public.analises_credito
  FOR EACH ROW EXECUTE FUNCTION private.analises_credito_exige_campos();

CREATE OR REPLACE FUNCTION private.analises_credito_grava_historico()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NEW.status IN ('aprovado', 'reprovado') THEN
    INSERT INTO public.analises_credito_historico
      (analise_id, acao, sinal_percentual, modo_fiscal, motivo_recusa, motivo, usuario_id)
    VALUES (NEW.id, NEW.status, NEW.sinal_percentual, NEW.modo_fiscal, NEW.motivo_recusa,
            NEW.parecer, NEW.decidido_por);
  ELSIF OLD.status IN ('aprovado', 'reprovado') THEN
    INSERT INTO public.analises_credito_historico
      (analise_id, acao, modo_fiscal_anterior, usuario_id)
    VALUES (NEW.id, 'reaberto', OLD.modo_fiscal, OLD.decidido_por);
  END IF;
  RETURN NULL;
END
$fn$;
REVOKE ALL ON FUNCTION private.analises_credito_grava_historico() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_analises_credito_historico ON public.analises_credito;
CREATE TRIGGER trg_analises_credito_historico
  AFTER UPDATE OF status ON public.analises_credito
  FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION private.analises_credito_grava_historico();

-- Depois de aprovado, só o Financeiro muda o modo fiscal, com motivo e histórico.
-- Chamada pela edge `credito-analise` (service_role), que já conferiu papel e
-- empresa do usuário e em seguida avisa o Champions.
CREATE OR REPLACE FUNCTION public.alterar_modo_fiscal_pedido(
  p_analise_id uuid,
  p_modo_fiscal text,
  p_motivo text,
  p_usuario_id uuid
)
RETURNS public.analises_credito
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_antes public.analises_credito%ROWTYPE;
  v_depois public.analises_credito%ROWTYPE;
BEGIN
  IF NOT public.has_any_role(p_usuario_id, ARRAY['admin'::public.app_role, 'financeiro'::public.app_role]) THEN
    RAISE EXCEPTION 'sem_permissao' USING ERRCODE = '42501';
  END IF;
  IF btrim(COALESCE(p_motivo, '')) = '' THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_antes FROM public.analises_credito WHERE id = p_analise_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'analise_nao_encontrada' USING ERRCODE = 'P0002';
  END IF;
  IF v_antes.status <> 'aprovado' THEN
    RAISE EXCEPTION 'analise_nao_aprovada' USING ERRCODE = '23514';
  END IF;
  IF p_modo_fiscal IS NULL OR p_modo_fiscal IS NOT DISTINCT FROM v_antes.modo_fiscal THEN
    RAISE EXCEPTION 'modo_fiscal_sem_mudanca' USING ERRCODE = '23514';
  END IF;

  PERFORM set_config('app.modo_fiscal_rpc', 'on', true);
  UPDATE public.analises_credito
     SET modo_fiscal = p_modo_fiscal,
         modo_fiscal_versao = modo_fiscal_versao + 1,
         modo_fiscal_callback_status = 'pendente',
         modo_fiscal_callback_erro = NULL
   WHERE id = p_analise_id
  RETURNING * INTO v_depois;
  PERFORM set_config('app.modo_fiscal_rpc', 'off', true);

  INSERT INTO public.analises_credito_historico
    (analise_id, acao, modo_fiscal_anterior, modo_fiscal, motivo, usuario_id)
  VALUES (p_analise_id, 'modo_fiscal_alterado', v_antes.modo_fiscal, p_modo_fiscal,
          left(btrim(p_motivo), 2000), p_usuario_id);

  RETURN v_depois;
END
$fn$;
REVOKE ALL ON FUNCTION public.alterar_modo_fiscal_pedido(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.alterar_modo_fiscal_pedido(uuid, text, text, uuid) TO service_role;
