CREATE OR REPLACE FUNCTION public.tarefas_efeito_falhou(p_evento_id uuid, p_efeito text, p_erro text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.tarefa_inbox_erros as e (evento_id, efeito, erro, proxima_em)
  values (p_evento_id, p_efeito, left(p_erro, 2000), now() + interval '5 minutes')
  on conflict (evento_id, efeito) do update
    set erro = excluded.erro, tentativas = e.tentativas + 1, resolvido_em = null,
        proxima_em = now() + least(interval '5 minutes' * power(2, least(e.tentativas, 10)), interval '6 hours');
  return p_efeito;
end;
$function$
