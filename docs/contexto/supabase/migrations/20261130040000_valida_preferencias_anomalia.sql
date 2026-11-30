-- COV-003 (auditoria 2026-11-20): migration 20260422114156 estava registrada
-- como aplicada no ledger de produção, mas a função/trigger
-- validate_user_anomalia_preferences nunca existiu em user_anomalia_preferences
-- (confirmado via pg_proc/pg_trigger). Até aqui a validação de
-- toast_duracao_segundos (3..30) e das severidades existia só em
-- src/hooks/anomaliaPreferencesValidation.ts — uma escrita direta via
-- PostgREST (fora da UI) podia gravar qualquer valor.
CREATE OR REPLACE FUNCTION public.validate_user_anomalia_preferences()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NEW.toast_duracao_segundos < 3 OR NEW.toast_duracao_segundos > 30 THEN
    RAISE EXCEPTION 'toast_duracao_segundos deve estar entre 3 e 30 segundos (recebido: %)',
      NEW.toast_duracao_segundos;
  END IF;

  IF NOT (NEW.toast_severidades_ativas <@ ARRAY['baixa','media','alta','critica']::text[]) THEN
    RAISE EXCEPTION 'toast_severidades_ativas contém valor inválido: %', NEW.toast_severidades_ativas;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_validate_user_anomalia_preferences ON public.user_anomalia_preferences;
CREATE TRIGGER trg_validate_user_anomalia_preferences
  BEFORE INSERT OR UPDATE ON public.user_anomalia_preferences
  FOR EACH ROW EXECUTE FUNCTION public.validate_user_anomalia_preferences();
