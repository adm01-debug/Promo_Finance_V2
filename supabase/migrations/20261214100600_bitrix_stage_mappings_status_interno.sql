-- bitrix24_stage_mappings: renome ADITIVO de lalamove_status -> status_interno.
--
-- A tabela veio de integração anterior (Lalamove) e hoje guarda o status
-- interno do título (pendente, pago, vencido...). Nada é apagado nem
-- renomeado: a coluna nova nasce ao lado, é preenchida a partir da antiga e
-- um gatilho mantém as duas iguais enquanto houver código lendo a antiga.
-- Depois de aprovada e aplicada, o front troca COLUNA_STATUS_INTERNO
-- (src/lib/bitrix/estagios.ts) e a coluna antiga pode sair numa migration
-- própria. Producao tem 0 linhas nesta tabela (verificado antes de escrever).
--
-- Também: uma etapa do Bitrix só pode ter um mapeamento (a tela já valida; o
-- índice garante contra escrita direta) e a tabela legada bitrix24_tokens
-- (0 linhas, sem leitor nem escritor; a fonte de verdade é bitrix_oauth_tokens)
-- ganha comentário para ninguém voltar a usá-la por engano.

-- Reprodutibilidade (replay do zero): em produção a tabela já tem bitrix_stage_id/bitrix_stage_name,
-- mas a migration 20260825110000 a cria só com id/lalamove_status/empresa_id/created_at.
-- Em produção estas duas linhas são no-op.
ALTER TABLE public.bitrix24_stage_mappings
  ADD COLUMN IF NOT EXISTS bitrix_stage_id text,
  ADD COLUMN IF NOT EXISTS bitrix_stage_name text;

ALTER TABLE public.bitrix24_stage_mappings
  ADD COLUMN IF NOT EXISTS status_interno text;

UPDATE public.bitrix24_stage_mappings
   SET status_interno = lalamove_status
 WHERE status_interno IS NULL;

CREATE OR REPLACE FUNCTION public.fn_bitrix_stage_mappings_sync_status()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.status_interno := COALESCE(NEW.status_interno, NEW.lalamove_status);
    NEW.lalamove_status := COALESCE(NEW.lalamove_status, NEW.status_interno);
  ELSIF NEW.status_interno IS DISTINCT FROM OLD.status_interno THEN
    NEW.lalamove_status := NEW.status_interno;
  ELSIF NEW.lalamove_status IS DISTINCT FROM OLD.lalamove_status THEN
    NEW.status_interno := NEW.lalamove_status;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_bitrix_stage_mappings_sync_status() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_bitrix_stage_mappings_sync_status ON public.bitrix24_stage_mappings;
CREATE TRIGGER trg_bitrix_stage_mappings_sync_status
  BEFORE INSERT OR UPDATE ON public.bitrix24_stage_mappings
  FOR EACH ROW EXECUTE FUNCTION public.fn_bitrix_stage_mappings_sync_status();

CREATE UNIQUE INDEX IF NOT EXISTS uq_bitrix24_stage_mappings_stage
  ON public.bitrix24_stage_mappings (upper(btrim(bitrix_stage_id)));

COMMENT ON COLUMN public.bitrix24_stage_mappings.status_interno IS
  'Status interno do título (pendente, pago, vencido...) para a etapa do Bitrix24. Substitui lalamove_status (legado, mantido em espelho).';
COMMENT ON COLUMN public.bitrix24_stage_mappings.lalamove_status IS
  'LEGADO: nome herdado de integração anterior. Use status_interno.';
COMMENT ON TABLE public.bitrix24_tokens IS
  'LEGADO sem uso: a fonte de verdade dos tokens do Bitrix24 é public.bitrix_oauth_tokens (por empresa). Não gravar aqui.';
