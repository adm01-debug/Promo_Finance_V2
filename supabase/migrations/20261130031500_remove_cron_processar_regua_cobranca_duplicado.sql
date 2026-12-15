-- Cron job #24 "processar-regua-cobranca-diario" (0 9 * * *) chamava
-- processar_regua_cobranca(null, false). A função exige p_empresa_id não-nulo
-- (RAISE EXCEPTION imediato se NULL) e é pensada para uso pontual pela tela
-- (useProcessarRegua), com empresa e usuário autenticado reais — nunca para
-- rodar sem contexto de empresa. Resultado: essa falhava TODO dia desde pelo
-- menos 2026-11-25 com "Sem permissão para esta empresa" (cron.job_run_details).
--
-- A régua de cobrança real e madura já roda via outro job, o #2
-- "executar-regua-cobranca-diaria" (0 12 * * *), que chama
-- invocar_regua_cobranca(false) e invoca a edge function
-- executar-regua-cobranca com sucesso todo dia — confirmado nos run_details.
-- O job #24 é duplicata órfã e estruturalmente incapaz de funcionar; removido.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'processar-regua-cobranca-diario') then
    perform cron.unschedule('processar-regua-cobranca-diario');
  end if;
end
$$;
