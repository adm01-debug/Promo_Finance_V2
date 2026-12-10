-- ============================================================
-- A7-colunas-inexistentes / NF-13 / BKL-WHATSAPP-COLUNA
--
-- Quatro tabelas divergem entre as migrations e o banco de producao:
-- em producao falta o que as edges gravam (health score, analise
-- preditiva, sentimento do WhatsApp e o provider_message_id da cobranca)
-- e sobra estrutura que nenhum codigo le (o esquema antigo do OCR).
-- Esta migration alinha as duas direcoes, de forma idempotente.
-- ============================================================

-- 1. health_scores_operacionais: a edge grava "detalhes" (jsonb) e o
--    upsert usa onConflict (empresa_id, snapshot_data) como chave do dia.
ALTER TABLE public.health_scores_operacionais
  ADD COLUMN IF NOT EXISTS detalhes jsonb;

-- Upsert do health score nao pode depender de indice parcial: o
-- ON CONFLICT (empresa_id, snapshot_data) so casa com restricao/inqindice
-- completo. Se houver duplicatas antigas, a migration avisa e segue.
DO $$
DECLARE
  v_dup int;
BEGIN
  SELECT count(*) INTO v_dup
  FROM (
    SELECT empresa_id, snapshot_data
    FROM public.health_scores_operacionais
    WHERE empresa_id IS NOT NULL
    GROUP BY empresa_id, snapshot_data
    HAVING count(*) > 1
  ) d;

  IF v_dup > 0 THEN
    RAISE WARNING 'health_scores_operacionais tem % pares (empresa_id, snapshot_data) duplicados; unicidade nao aplicada', v_dup;
  ELSE
    DROP INDEX IF EXISTS public.idx_health_scores_unique;
    ALTER TABLE public.health_scores_operacionais
      ADD CONSTRAINT health_scores_operacionais_empresa_data_key
      UNIQUE (empresa_id, snapshot_data);
  END IF;
END $$;

-- 2. historico_analises_preditivas: o analisador salva o payload inteiro,
--    o input e as projecoes (executar-analise-preditiva).
ALTER TABLE public.historico_analises_preditivas
  ADD COLUMN IF NOT EXISTS analise_completa jsonb,
  ADD COLUMN IF NOT EXISTS dados_analisados jsonb,
  ADD COLUMN IF NOT EXISTS projecoes jsonb;

-- 3. historico_cobranca_whatsapp: whatsapp-ai-analyzer grava o sentimento;
--    "erro_mensagem" e o nome usado pelas RPCs de fila (o codigo de
--    aplicacao nunca le essa coluna em producao).
ALTER TABLE public.historico_cobranca_whatsapp
  ADD COLUMN IF NOT EXISTS ia_sentimento text,
  ADD COLUMN IF NOT EXISTS erro_mensagem text;

-- 4. execucoes_cobranca: whatsapp-webhook correlaciona a resposta do
--    cliente pelo provider_message_id do envio.
ALTER TABLE public.execucoes_cobranca
  ADD COLUMN IF NOT EXISTS provider_message_id text;

CREATE INDEX IF NOT EXISTS idx_execucoes_cobranca_provider_message_id
  ON public.execucoes_cobranca (provider_message_id)
  WHERE provider_message_id IS NOT NULL;

-- 5. notas_fiscais_ocr: o esquema em producao e o do XML da NF (chave,
--    numeros, valores, itens) e nao tem o que processar-nf-ocr grava
--    (arquivo, tipo, criado_por). Mantem arquivo_url por compatibilidade
--    com as NFs ja registradas.
DO $$
BEGIN
  IF to_regclass('public.notas_fiscais_ocr') IS NULL THEN
    RETURN;
  END IF;

  -- Guarda pelo esquema ANTIGO (xml_raw), nao pelo nome do arquivo: o
  -- esquema canonico das migrations tambem tem arquivo_url NOT NULL.
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'notas_fiscais_ocr'
      AND column_name = 'xml_raw'
  ) THEN
    ALTER TABLE public.notas_fiscais_ocr
      ADD COLUMN IF NOT EXISTS arquivo_tipo text,
      ADD COLUMN IF NOT EXISTS mensagem_erro text,
      ADD COLUMN IF NOT EXISTS conta_pagar_id uuid REFERENCES public.contas_pagar(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS criado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL;

    CREATE INDEX IF NOT EXISTS idx_notas_fiscais_ocr_criado_por
      ON public.notas_fiscais_ocr (criado_por, created_at DESC);

    -- O codigo so conhece "mensagem_erro"; sem isto fica uma segunda coluna
    -- de erro vazia, gravada por nenhuma versao das migrations.
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'notas_fiscais_ocr'
        AND column_name = 'erro_mensagem'
    ) AND NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'notas_fiscais_ocr'
        AND column_name = 'mensagem_erro'
    ) THEN
      ALTER TABLE public.notas_fiscais_ocr RENAME COLUMN erro_mensagem TO mensagem_erro;
    END IF;

    -- Colunas do esquema antigo (20260418143540) sem nenhum leitor em
    -- producao: dados_extraidos fica, as demais saem.
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS chave_acesso;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS numero;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS serie;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS cnpj_emitente;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS nome_emitente;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS cnpj_destinatario;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS nome_destinatario;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS data_emissao;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS valor_total;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS valor_icms;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS valor_pis;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS valor_cofins;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS valor_ipi;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS itens;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS emitente_cnpj;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS emitente_nome;
    ALTER TABLE public.notas_fiscais_ocr DROP COLUMN IF EXISTS xml_raw;
  END IF;

  -- A edge processar-nf-ocr grava a linha antes de subir o arquivo; os dois
  -- esquemas exigem arquivo_url.
  ALTER TABLE public.notas_fiscais_ocr ALTER COLUMN arquivo_url DROP NOT NULL;

  -- Esquema antigo: o status sai do enum public.status_nf_ocr.
  -- O guard nao pode ser `= 'public.status_nf_ocr'::regtype`: o literal de tipo
  -- e resolvido ao compilar o bloco, entao num banco sem o enum (o caso de
  -- producao) a comparacao aborta com 42704 antes do IF EXISTS decidir. Por OID
  -- a ausencia vira NULL e a condicao simplesmente nao entra.
  IF (SELECT a.atttypid FROM pg_attribute a
       WHERE a.attrelid = 'public.notas_fiscais_ocr'::regclass
         AND a.attname = 'status'
         AND NOT a.attisdropped)
     = (SELECT t.oid FROM pg_type t
         JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'public' AND t.typname = 'status_nf_ocr') THEN
    ALTER TABLE public.notas_fiscais_ocr
      ALTER COLUMN status TYPE text USING status::text;
    -- Sem CASCADE: se algum objeto ainda depender do enum, o replay acusa.
  END IF;

  ALTER TABLE public.notas_fiscais_ocr
    ALTER COLUMN status SET DEFAULT 'processada';

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.notas_fiscais_ocr'::regclass
      AND conname = 'notas_fiscais_ocr_status_check'
  ) THEN
    ALTER TABLE public.notas_fiscais_ocr
      ADD CONSTRAINT notas_fiscais_ocr_status_check
      CHECK (status IN ('pendente', 'processando', 'sucesso', 'processada', 'erro'));
  END IF;
END $$;

COMMENT ON COLUMN public.health_scores_operacionais.detalhes IS
  'Pesos usados no calculo do score (A7).';
COMMENT ON COLUMN public.execucoes_cobranca.provider_message_id IS
  'ID da mensagem no provedor (Evolution/Asaas); correlaciona resposta do cliente.';
COMMENT ON COLUMN public.historico_cobranca_whatsapp.ia_sentimento IS
  'Sentimento detectado pelo whatsapp-ai-analyzer.';

-- 6. contas_receber: o trigger de log chamava registrar_evento_receber com a
--    assinatura (uuid, text, text) — o 3o argumento e jsonb —, entao TODO
--    INSERT em contas_receber abortava ("invalid input syntax for type json").
--    Passa a usar p_tipo/p_mensagem, como a migration de origem pretendia.
CREATE OR REPLACE FUNCTION public.trigger_log_receber_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    PERFORM public.registrar_evento_receber(
      NEW.id, 'criacao', '{}'::jsonb, 'criacao', 'Titulo criado no sistema'
    );
  ELSIF (OLD.status IS DISTINCT FROM NEW.status) THEN
    PERFORM public.registrar_evento_receber(
      NEW.id,
      'status_change',
      jsonb_build_object('old_status', OLD.status, 'new_status', NEW.status),
      'status_change',
      format('Status alterado de %s para %s', OLD.status, NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$function$;

-- 7. logs_baixa_automatica: producao ja tem conta_receber_id/resultado/detalhes
--    (consumidos por registrar_evento_receber e pelo log da importacao), mas o
--    replay nao — sem isso a criacao de titulo aborta e o log da importacao de
--    extrato nao tem onde gravar.
DO $$
BEGIN
  IF to_regclass('public.logs_baixa_automatica') IS NULL THEN
    RETURN;
  END IF;

  ALTER TABLE public.logs_baixa_automatica
    ADD COLUMN IF NOT EXISTS conta_receber_id uuid,
    ADD COLUMN IF NOT EXISTS resultado text,
    ADD COLUMN IF NOT EXISTS detalhes jsonb;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.logs_baixa_automatica'::regclass
      AND conname = 'logs_baixa_automatica_conta_receber_id_fkey'
  ) THEN
    ALTER TABLE public.logs_baixa_automatica
      ADD CONSTRAINT logs_baixa_automatica_conta_receber_id_fkey
      FOREIGN KEY (conta_receber_id) REFERENCES public.contas_receber(id) ON DELETE SET NULL;
  END IF;

  -- Em producao esta tabela nao tem `empresa_id` (o log e por usuario e por
  -- titulo); nos ambientes que tem, a coluna aceita nulo desde a criacao. O
  -- ALTER cego abortava com 42703 nesse caso, que e o de producao.
  IF EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'public.logs_baixa_automatica'::regclass
      AND attname = 'empresa_id' AND NOT attisdropped
  ) THEN
    ALTER TABLE public.logs_baixa_automatica ALTER COLUMN empresa_id DROP NOT NULL;
  END IF;

  -- O replay (20260508114336) criou arquivo_nome/total_registros NOT NULL; a
  -- tabela de producao nao tem essas colunas, e a RPC de evento nao tem arquivo
  -- para informar. Sem o guard o replay aborta com 42703.
  IF EXISTS (SELECT 1 FROM pg_attribute
              WHERE attrelid = 'public.logs_baixa_automatica'::regclass
                AND attname = 'arquivo_nome' AND NOT attisdropped) THEN
    ALTER TABLE public.logs_baixa_automatica ALTER COLUMN arquivo_nome DROP NOT NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_attribute
              WHERE attrelid = 'public.logs_baixa_automatica'::regclass
                AND attname = 'total_registros' AND NOT attisdropped) THEN
    ALTER TABLE public.logs_baixa_automatica ALTER COLUMN total_registros DROP NOT NULL;
  END IF;
END $$;

-- 8. registrar_evento_receber passa a preencher a empresa do titulo (a coluna
--    e opcional, mas o alerta fica visivel para quem tem acesso a empresa).
CREATE OR REPLACE FUNCTION public.registrar_evento_receber(
  p_conta_id uuid,
  p_evento text DEFAULT NULL::text,
  p_detalhes jsonb DEFAULT '{}'::jsonb,
  p_tipo text DEFAULT 'sistema'::text,
  p_mensagem text DEFAULT NULL::text,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_uid uuid := (select auth.uid());
  v_empresa uuid;
  v_found boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Acesso negado: autenticacao requerida';
  END IF;
  IF p_conta_id IS NULL THEN
    RAISE EXCEPTION 'Conta nao informada';
  END IF;

  SELECT true, cr.empresa_id INTO v_found, v_empresa
  FROM public.contas_receber cr WHERE cr.id = p_conta_id;

  IF NOT COALESCE(v_found, false) THEN
    RAISE EXCEPTION 'Conta a receber inexistente';
  END IF;
  IF v_empresa IS NOT NULL AND NOT public.empresa_acessivel(v_empresa) THEN
    RAISE EXCEPTION 'Acesso negado a empresa da conta informada';
  END IF;

  -- `empresa_id` nao existe na tabela em producao (o log e por usuario e por
  -- titulo); o valor continua em `detalhes` para nao perder a informacao.
  INSERT INTO public.logs_baixa_automatica (
    user_id, conta_receber_id, resultado, mensagem, detalhes, created_at
  ) VALUES (
    v_uid,
    p_conta_id,
    COALESCE(p_tipo, p_evento, 'evento'),
    p_mensagem,
    COALESCE(NULLIF(p_metadata, '{}'::jsonb), p_detalhes, '{}'::jsonb)
      || CASE WHEN v_empresa IS NULL THEN '{}'::jsonb
              ELSE jsonb_build_object('empresa_id', v_empresa) END,
    now()
  );
END;
$function$;
