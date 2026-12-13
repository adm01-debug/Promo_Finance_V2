-- COV-004 (auditoria 2026-11-20): migrations 20260423125524/20260423130838
-- estão no ledger de produção como aplicadas, mas a função/trigger
-- validate_saved_filter_subscription_rules nunca existiu em
-- saved_filter_subscriptions (confirmado via pg_proc/pg_trigger — só havia
-- trigger de updated_at). Os limites (rate_limit_max 1-100,
-- rate_limit_window_min 1-1440 em SubscriptionPopover.tsx:309-310,323-324) e
-- as severidades válidas (useSavedFilterSubscriptions.ts:12) existiam só na
-- UI — escrita direta via PostgREST gravava qualquer valor.
CREATE OR REPLACE FUNCTION public.validate_saved_filter_subscription_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
BEGIN
  IF NEW.rate_limit_max < 1 OR NEW.rate_limit_max > 100 THEN
    RAISE EXCEPTION 'rate_limit_max deve estar entre 1 e 100 (recebido: %)', NEW.rate_limit_max;
  END IF;

  IF NEW.rate_limit_window_min < 1 OR NEW.rate_limit_window_min > 1440 THEN
    RAISE EXCEPTION 'rate_limit_window_min deve estar entre 1 e 1440 (recebido: %)',
      NEW.rate_limit_window_min;
  END IF;

  IF NOT (NEW.severidades_criticas <@ ARRAY['baixa','media','alta','critica']::text[]) THEN
    RAISE EXCEPTION 'severidades_criticas contém valor inválido: %', NEW.severidades_criticas;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_validate_saved_filter_subscription_rules ON public.saved_filter_subscriptions;
CREATE TRIGGER trg_validate_saved_filter_subscription_rules
  BEFORE INSERT OR UPDATE ON public.saved_filter_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.validate_saved_filter_subscription_rules();
