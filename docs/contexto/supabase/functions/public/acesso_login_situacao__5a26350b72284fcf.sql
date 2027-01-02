CREATE OR REPLACE FUNCTION public.acesso_login_situacao(p_colaborador uuid, OUT motivo text, OUT conta uuid)
 RETURNS record
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  n public.acesso_usuario%rowtype;
  c public.acesso_login_config%rowtype;
  d public.acesso_usuario%rowtype;
  v_email text;
  v_contas uuid[];
begin
  select * into n from public.acesso_usuario u where u.colaborador_id = p_colaborador;
  if not found or not n.ativo or n.valido_ate <= now() then
    motivo := 'pessoa_inativa'; return;
  end if;
  conta := coalesce(n.auth_user_id, n.user_id);
  if conta is not null then
    motivo := 'ja_ligada'; return;
  end if;
  v_email := lower(btrim(n.email));
  if v_email = '' then
    motivo := 'sem_email'; return;
  end if;
  select coalesce(array_agg(a.id), '{}') into v_contas from auth.users a where lower(btrim(a.email)) = v_email;
  if cardinality(v_contas) <> 1 then
    motivo := case when cardinality(v_contas) = 0 then 'sem_login_com_este_email' else 'mais_de_um_login' end; return;
  end if;
  conta := v_contas[1];
  -- Ficha antiga de desligado nao conta: e o caso de quem foi recontratado.
  if (select count(*) from public.acesso_usuario u
       where lower(btrim(u.email)) = v_email and (u.ativo or u.situacao is distinct from 'desligado')) > 1 then
    motivo := 'email_de_mais_de_uma_pessoa'; return;
  end if;
  select * into d from public.acesso_usuario u where coalesce(u.auth_user_id, u.user_id) = conta;
  if found and (d.ativo or d.situacao is distinct from 'desligado') then
    motivo := 'login_de_outra_pessoa'; return;
  end if;
  -- A caixa de e-mail pode ter sido de outra pessoa, que saiu: a senha e a sessao seriam dela. So passa
  -- sozinho para ficha com o mesmo nome (recontratado); o resto quem liga e gente.
  if exists (select 1 from public.acesso_usuario u
              where u.colaborador_id is distinct from p_colaborador
                and (lower(btrim(u.email)) = v_email or coalesce(u.auth_user_id, u.user_id) = conta)
                and (btrim(coalesce(n.nome, '')) = ''
                     or lower(regexp_replace(btrim(coalesce(u.nome, '')), '\s+', ' ', 'g'))
                        <> lower(regexp_replace(btrim(n.nome), '\s+', ' ', 'g')))) then
    motivo := 'login_de_quem_saiu'; return;
  end if;
  select * into c from public.acesso_login_config where unica;
  if not split_part(v_email, '@', 2) = any (c.dominios) then
    motivo := 'email_fora_da_empresa'; return;
  end if;
  if not public.acesso_login_vale(conta) then
    motivo := 'login_nao_confirmado'; return;
  end if;
  if exists (select 1 from public.acesso_papeis p
              where p.colaborador_id = p_colaborador and p.ativo and p.papel in ('admin', '*')
                and (p.valido_ate is null or p.valido_ate > now())) then
    motivo := 'papel_de_administrador'; return;           -- administrador quem liga e gente
  end if;
  motivo := case when c.automatico then 'pode_ligar' else 'automatico_desligado' end;
end;
$function$
