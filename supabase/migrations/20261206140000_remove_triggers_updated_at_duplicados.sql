-- Etapa 134 (docs/qa/04-PLANO.md:1645) — remove os tres gatilhos legados de updated_at (ACH-INT-10).
--
-- Conferido em producao (pg_trigger, schema public, tgisinternal = false): tres tabelas tinham
-- DOIS gatilhos BEFORE UPDATE FOR EACH ROW (tgtype = 19) escrevendo NEW.updated_at, e os tres
-- corpos sao identicos — "NEW.updated_at = now(); RETURN NEW;":
--
--   nfe_recebidas              trg_nfe_rec_updated                          tg_touch_updated_at
--                              trg_nfe_recebidas_updated_at                  update_updated_at_column   <- fica
--   user_anomalia_preferences  tr_user_anomalia_preferences_updated_at      handle_updated_at
--                              set_updated_at_7c3e342523c10fdce4a8           update_updated_at_column   <- fica
--   user_onboarding_progress   tr_user_onboarding_progress_updated_at       handle_updated_at
--                              set_updated_at_843738dbe839129b260e           update_updated_at_column   <- fica
--
-- Sai o que usa `handle_updated_at` / `tg_touch_updated_at`; fica o canonico
-- `update_updated_at_column`, que e o mesmo das demais tabelas do schema. Nenhum efeito de dado
-- muda: os tres corpos fazem exatamente o mesmo. Nenhuma funcao e apagada.
--
-- Nao toca no `trg_validate_user_anomalia_preferences` (tgtype = 23, BEFORE INSERT OR UPDATE,
-- validacao) nem em gatilho de contas_pagar/contas_receber/boletos.
--
-- As definicoes removidas, para reversao:
--   CREATE TRIGGER trg_nfe_rec_updated BEFORE UPDATE ON public.nfe_recebidas
--     FOR EACH ROW EXECUTE FUNCTION tg_touch_updated_at();
--   CREATE TRIGGER tr_user_anomalia_preferences_updated_at BEFORE UPDATE ON public.user_anomalia_preferences
--     FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
--   CREATE TRIGGER tr_user_onboarding_progress_updated_at BEFORE UPDATE ON public.user_onboarding_progress
--     FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

BEGIN;

DROP TRIGGER IF EXISTS trg_nfe_rec_updated ON public.nfe_recebidas;
DROP TRIGGER IF EXISTS tr_user_anomalia_preferences_updated_at ON public.user_anomalia_preferences;
DROP TRIGGER IF EXISTS tr_user_onboarding_progress_updated_at ON public.user_onboarding_progress;

COMMIT;
