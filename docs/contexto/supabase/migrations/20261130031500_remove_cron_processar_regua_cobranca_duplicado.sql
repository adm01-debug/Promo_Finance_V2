do $$
begin
  if exists (select 1 from cron.job where jobname = 'processar-regua-cobranca-diario') then
    perform cron.unschedule('processar-regua-cobranca-diario');
  end if;
end
$$;
