-- Fila de cobranças: a RPC processar_fila_cobrancas está quebrada em produção.
--
-- Sintoma real (verificado em 2026-12-16 no PostgREST de produção):
--   POST /rest/v1/rpc/processar_fila_cobrancas  ->
--   42703  column f.agendado_para does not exist
-- Com isso o botão "Processar fila" (edge processar-fila-cobrancas) termina
-- sempre em 500 e nenhuma cobrança da fila é reivindicada.
--
-- Causa: 20261209140000_a018_reprocessar_fila_cobrancas reaplicou o corpo de
-- 20260317001356 (março), que referencia o desenho ORIGINAL da tabela
-- (agendado_para, prioridade, mensagem_renderizada, processado_em).
-- O desenho vigente é o de 20260518171156 (maio): scheduled_for, sent_at,
-- etapa_id, e a mensagem renderizada a partir de templates_cobranca via
-- regua_cobranca_etapas. Os dois arquivos usam CREATE TABLE IF NOT EXISTS,
-- então em produção (tabela já existente) o segundo nunca aplicou nada: o
-- schema vivo é o de maio e é ele que esta migration assume.
--
-- Nada é apagado: colunas legadas, se existirem, são preservadas; os dados são
-- copiados para as colunas vivas antes de a função passar a usá-las.
-- A reserva continua sendo FOR UPDATE SKIP LOCKED (nenhum status artificial),
-- como documenta a própria edge: "a RPC apenas reserva".

DO $$
BEGIN
  IF to_regclass('public.fila_cobrancas') IS NOT NULL THEN
    ALTER TABLE public.fila_cobrancas ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ;
    ALTER TABLE public.fila_cobrancas ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ;
    ALTER TABLE public.fila_cobrancas ADD COLUMN IF NOT EXISTS etapa_id UUID;
    ALTER TABLE public.fila_cobrancas ADD COLUMN IF NOT EXISTS provider TEXT;
    ALTER TABLE public.fila_cobrancas ADD COLUMN IF NOT EXISTS last_error TEXT;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'fila_cobrancas'
         AND column_name = 'agendado_para'
    ) THEN
      EXECUTE $sql$
        UPDATE public.fila_cobrancas
           SET scheduled_for = COALESCE(scheduled_for, agendado_para, created_at, now())
         WHERE scheduled_for IS NULL
      $sql$;
    ELSE
      UPDATE public.fila_cobrancas
         SET scheduled_for = COALESCE(created_at, now())
       WHERE scheduled_for IS NULL;
    END IF;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'fila_cobrancas'
         AND column_name = 'processado_em'
    ) THEN
      EXECUTE $sql$
        UPDATE public.fila_cobrancas
           SET sent_at = COALESCE(sent_at, processado_em)
         WHERE sent_at IS NULL
      $sql$;
    END IF;

    ALTER TABLE public.fila_cobrancas ALTER COLUMN scheduled_for SET DEFAULT now();
    ALTER TABLE public.fila_cobrancas ALTER COLUMN scheduled_for SET NOT NULL;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.processar_fila_cobrancas(p_limite INTEGER DEFAULT 50)
RETURNS TABLE(
  fila_id UUID,
  canal TEXT,
  destinatario TEXT,
  mensagem TEXT,
  cliente_nome TEXT,
  etapa TEXT,
  conta_receber_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limite INTEGER := GREATEST(COALESCE(p_limite, 0), 0);
BEGIN
  RETURN QUERY
    WITH reservadas AS (
      SELECT f.id,
             f.canal,
             f.destinatario,
             f.cliente_nome,
             f.etapa,
             f.conta_receber_id,
             f.etapa_id
        FROM public.fila_cobrancas f
       WHERE f.status = 'pendente'
         AND (f.scheduled_for IS NULL OR f.scheduled_for <= now())
       ORDER BY f.scheduled_for ASC NULLS FIRST, f.created_at ASC
       LIMIT v_limite
       FOR UPDATE OF f SKIP LOCKED
    )
    SELECT r.id,
           r.canal,
           r.destinatario,
           COALESCE(t.corpo, '')::TEXT AS mensagem,
           r.cliente_nome,
           r.etapa,
           r.conta_receber_id
      FROM reservadas r
      LEFT JOIN public.regua_cobranca_etapas e ON e.id = r.etapa_id
      LEFT JOIN public.templates_cobranca t ON t.id = e.template_id;
END;
$$;

REVOKE ALL ON FUNCTION public.processar_fila_cobrancas(INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.processar_fila_cobrancas(INTEGER) TO authenticated, service_role;

COMMENT ON FUNCTION public.processar_fila_cobrancas(INTEGER) IS
  'Reivindica lote da fila de cobrancas (FOR UPDATE SKIP LOCKED) no schema vivo: scheduled_for, sem status artificial. Mensagem vem do template da etapa.';
