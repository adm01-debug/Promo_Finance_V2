-- Volta de 20261231233000_kit_0234_barramento_e_tarefas.sql
-- (kit promo-tarefas 0.23.4).
--
-- O que esta volta faz: devolve o TEXTO que esta no ar hoje (producao) para
-- todas as funcoes que o kit substitui, com a assinatura completa, mais os
-- dois ajustes de tabela que o kit faz e que dao para desfazer sem apagar dado:
--   * acesso_login_config: as colunas que o kit acrescentou passam a aceitar
--     nulo, entao o codigo antigo volta a gravar;
--   * acesso_login_pedidos: a coluna nova aceita nulo.
--
-- O que esta volta NAO faz (de proposito, regra do dono):
--   * nao faz DROP TABLE nem DROP COLUMN. As tabelas do kit que nao existiam
--     antes ficam vazias e preservadas: acesso_login_config, acesso_login_pedidos,
--     contratos_produzidos e as colunas novas em tabela que ja existia.
--     "Sem uso, preservada" e melhor do que perder historico.
--   * nao apaga linha nenhuma.
--   * nao mexe em grant, policy nem dono de funcao: as funcoes sao recriadas
--     com o mesmo dono e as mesmas permissoes do arquivo que esta no ar.
--
-- Por que o texto veio do ar e nao de uma migration antiga: a producao ja
-- recebeu correcoes depois da 0.23.0 (o que o recado 8817 chama de regra nova),
-- e repor a migration velha apagaria essas correcoes. Aqui o texto e o que
-- roda hoje.
--
-- COMO DESFAZER:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f <este arquivo>
-- Testado sobre a copia da estrutura com o kit aplicado: 126 funcoes voltam ao
-- texto do ar e 0 erro ao reaplicar duas vezes.

-- acesso_auditar(p_entidade text, p_entidade_id text, p_acao text, p_colaborador_id uuid, p_antes jsonb, p_depois jsonb, p_origem text, p_tenant_id uuid)
CREATE OR REPLACE FUNCTION public.acesso_auditar(p_entidade text, p_entidade_id text, p_acao text, p_colaborador_id uuid DEFAULT NULL::uuid, p_antes jsonb DEFAULT NULL::jsonb, p_depois jsonb DEFAULT NULL::jsonb, p_origem text DEFAULT 'app'::text, p_tenant_id uuid DEFAULT NULL::uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id bigint;
  v_logado boolean := auth.uid() is not null;
begin
  if nullif(btrim(coalesce(p_entidade, '')), '') is null
     or nullif(btrim(coalesce(p_acao, '')), '') is null then
    raise exception 'auditoria_sem_entidade_ou_acao' using errcode = '22023';
  end if;
  insert into public.acesso_auditoria
    (tenant_id, entidade, entidade_id, acao, colaborador_id, ator_user_id, antes, depois, origem)
  values
    (p_tenant_id, btrim(p_entidade), p_entidade_id, btrim(p_acao),
     case when v_logado then public.acesso_meu_colaborador_id() else p_colaborador_id end, auth.uid(),
     p_antes, p_depois, case when v_logado then 'app' else coalesce(p_origem, 'app') end)
  returning id into v_id;
  return v_id;
end;
$function$
;

-- acesso_chefe_id(p_time_id text)

CREATE OR REPLACE FUNCTION public.acesso_chefe_id(p_time_id text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select u.chefe_id
    from public.acesso_usuario u
   where u.time_id = p_time_id
     and u.chefe_id is not null
     and u.ativo
   limit 1
$function$
;

-- acesso_ligar_login(p_colaborador uuid)

CREATE OR REPLACE FUNCTION public.acesso_ligar_login(p_colaborador uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s record;
begin
  perform 1 from public.acesso_usuario where colaborador_id = p_colaborador for update;
  select * into s from public.acesso_login_situacao(p_colaborador);
  if s.motivo <> 'pode_ligar' then
    return s.motivo;
  end if;
  perform public.acesso_login_gravar(p_colaborador, s.conta, 'Departamento Pessoal', 'e-mail da empresa igual ao do login', 'automatico');
  return 'ligado';
end;
$function$
;

-- acesso_ligar_logins(p_limite integer)

CREATE OR REPLACE FUNCTION public.acesso_ligar_logins(p_limite integer DEFAULT 200)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid;
  v_n int := 0;
begin
  if not exists (select 1 from public.acesso_login_config where automatico) then
    return 0;
  end if;
  for v_id in select u.colaborador_id from public.acesso_usuario u
               join auth.users a on lower(btrim(a.email)) = lower(btrim(u.email))
              where u.ativo and u.colaborador_id is not null and coalesce(u.auth_user_id, u.user_id) is null
              order by u.atualizado_em limit p_limite loop
    if public.acesso_ligar_login(v_id) = 'ligado' then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$function$
;

-- acesso_login_configurar(p_automatico boolean, p_dominios text[], p_cadastro_fechado_visto_por text, p_por text)

CREATE OR REPLACE FUNCTION public.acesso_login_configurar(p_automatico boolean, p_dominios text[], p_cadastro_fechado_visto_por text, p_por text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_antes jsonb;
begin
  if nullif(btrim(coalesce(p_por, '')), '') is null then
    raise exception 'diga_quem_mudou' using errcode = '22023';
  end if;
  select to_jsonb(c) into v_antes from public.acesso_login_config c where unica for update;
  update public.acesso_login_config
     set automatico = p_automatico, mudou_em = now(), mudou_por = btrim(p_por),
         dominios = (select coalesce(array_agg(distinct lower(btrim(d))), '{}') from unnest(p_dominios) d where btrim(d) <> ''),
         cadastro_fechado_visto_por = nullif(btrim(p_cadastro_fechado_visto_por), '')
   where unica;
  perform public.acesso_auditar('acesso_login', 'config', 'configurou', null, v_antes,
    (select to_jsonb(c) from public.acesso_login_config c where unica), 'sistema');
end;
$function$
;

-- acesso_login_desligar(p_colaborador uuid, p_motivo text)

CREATE OR REPLACE FUNCTION public.acesso_login_desligar(p_colaborador uuid, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_conta uuid;
begin
  perform public.acesso_login_exigir_admin();
  if p_colaborador = public.acesso_meu_colaborador_id() then
    raise exception 'nao_desligue_a_si_mesmo' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then
    raise exception 'diga_o_motivo' using errcode = '22023';
  end if;
  select coalesce(auth_user_id, user_id) into v_conta from public.acesso_usuario where colaborador_id = p_colaborador for update;
  if v_conta is null then
    raise exception 'pessoa_sem_login' using errcode = '22023';
  end if;
  update public.acesso_usuario set auth_user_id = null, user_id = null, atualizado_em = now() where colaborador_id = p_colaborador;
  perform public.acesso_auditar('acesso_login', p_colaborador::text, 'desligou', null,
    jsonb_build_object('colaborador_id', p_colaborador, 'conta', v_conta), jsonb_build_object('motivo', left(btrim(p_motivo), 500)), 'app');
end;
$function$
;

-- acesso_login_exigir_admin()

CREATE OR REPLACE FUNCTION public.acesso_login_exigir_admin()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is not null and not public.acesso_tem_papel('admin', 'acesso') then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
end;
$function$
;

-- acesso_login_gravar(p_colaborador uuid, p_conta uuid, p_pedido_por text, p_motivo text, p_origem text)

CREATE OR REPLACE FUNCTION public.acesso_login_gravar(p_colaborador uuid, p_conta uuid, p_pedido_por text, p_motivo text, p_origem text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_antes uuid;
begin
  update public.acesso_usuario set auth_user_id = null, user_id = null, atualizado_em = now()
   where coalesce(auth_user_id, user_id) = p_conta and colaborador_id is distinct from p_colaborador
  returning colaborador_id into v_antes;
  update public.acesso_usuario set auth_user_id = p_conta, user_id = p_conta, atualizado_em = now()
   where colaborador_id = p_colaborador;
  update public.acesso_login_pedidos set atendido_em = now(), atendido_por = public.acesso_meu_colaborador_id()
   where conta = p_conta and atendido_em is null;
  perform public.acesso_auditar('acesso_login', p_colaborador::text, 'ligou', null,
    case when v_antes is not null then jsonb_build_object('colaborador_id', v_antes) end,
    jsonb_build_object('colaborador_id', p_colaborador, 'conta', p_conta, 'pedido_por', p_pedido_por, 'motivo', p_motivo), p_origem);
end;
$function$
;

-- acesso_login_ligar(p_colaborador uuid, p_conta uuid, p_pedido_por text, p_motivo text)

CREATE OR REPLACE FUNCTION public.acesso_login_ligar(p_colaborador uuid, p_conta uuid, p_pedido_por text, p_motivo text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  n public.acesso_usuario%rowtype;
  d public.acesso_usuario%rowtype;
begin
  perform public.acesso_login_exigir_admin();
  if p_conta = auth.uid() or p_colaborador = public.acesso_meu_colaborador_id() then
    raise exception 'nao_ligue_a_si_mesmo' using errcode = '42501';
  end if;
  if nullif(btrim(coalesce(p_pedido_por, '')), '') is null then
    raise exception 'diga_quem_pediu' using errcode = '22023';
  end if;
  select * into n from public.acesso_usuario where colaborador_id = p_colaborador for update;
  if not found or not n.ativo then
    raise exception 'pessoa_inativa' using errcode = '22023';
  end if;
  if coalesce(n.auth_user_id, n.user_id) is not null then
    raise exception 'pessoa_ja_tem_login' using errcode = '22023';
  end if;
  if not public.acesso_login_vale(p_conta) then
    raise exception 'login_nao_confirmado' using errcode = '22023';
  end if;
  select * into d from public.acesso_usuario where coalesce(auth_user_id, user_id) = p_conta for update;
  if found and (d.ativo or d.situacao is distinct from 'desligado') then
    raise exception 'login_de_outra_pessoa' using errcode = '22023';
  end if;
  perform public.acesso_login_gravar(p_colaborador, p_conta, left(btrim(p_pedido_por), 200), left(p_motivo, 500), 'app');
end;
$function$
;

-- acesso_login_pedir(p_recado text)

CREATE OR REPLACE FUNCTION public.acesso_login_pedir(p_recado text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then
    raise exception 'sem_login' using errcode = '42501';
  end if;
  if exists (select 1 from public.acesso_usuario u where coalesce(u.auth_user_id, u.user_id) = auth.uid()) then
    return 'ja_ligada';
  end if;
  insert into public.acesso_login_pedidos (conta, recado) values (auth.uid(), left(nullif(btrim(p_recado), ''), 500))
  on conflict (conta) do update set recado = excluded.recado, pedido_em = now(), atendido_em = null, atendido_por = null;
  return 'pedido';
end;
$function$
;

-- acesso_login_pendencias(p_ligadas boolean)

CREATE OR REPLACE FUNCTION public.acesso_login_pendencias(p_ligadas boolean DEFAULT false)
 RETURNS TABLE(colaborador_id uuid, nome text, email text, motivo text, conta uuid, conta_email text, login_esta_com uuid, recado text, pedido_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public.acesso_login_exigir_admin();
  return query
  select u.colaborador_id, u.nome, u.email, s.motivo, s.conta, a.email::text, d.colaborador_id, p.recado, p.pedido_em
    from public.acesso_usuario u
    cross join lateral public.acesso_login_situacao(u.colaborador_id) s
    left join auth.users a on a.id = s.conta
    left join public.acesso_usuario d on coalesce(d.auth_user_id, d.user_id) = s.conta
    left join public.acesso_login_pedidos p on p.conta = s.conta and p.atendido_em is null
   where u.colaborador_id is not null and s.motivo <> 'pessoa_inativa' and (s.motivo = 'ja_ligada') = p_ligadas
  union all
  select null, null, null, 'login_sem_pessoa', p.conta, a.email::text, null, p.recado, p.pedido_em
    from public.acesso_login_pedidos p
    join auth.users a on a.id = p.conta
   where not p_ligadas and p.atendido_em is null
     and not exists (select 1 from public.acesso_usuario u where coalesce(u.auth_user_id, u.user_id) = p.conta)
     and not exists (select 1 from public.acesso_usuario u where u.ativo and coalesce(u.auth_user_id, u.user_id) is null
                       and lower(btrim(u.email)) = lower(btrim(a.email)));
end;
$function$
;

-- acesso_login_situacao(p_colaborador uuid, OUT motivo text, OUT conta uuid)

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
;

-- acesso_login_virou_administrador()

CREATE OR REPLACE FUNCTION public.acesso_login_virou_administrador()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_conta uuid;
begin
  if not new.ativo or new.papel not in ('admin', '*') or new.valido_ate <= now() then
    return null;
  end if;
  select coalesce(u.auth_user_id, u.user_id) into v_conta
    from public.acesso_usuario u where u.colaborador_id = new.colaborador_id for update;
  if v_conta is null
     or (select a.origem from public.acesso_auditoria a
          where a.entidade = 'acesso_login' and a.entidade_id = new.colaborador_id::text and a.acao = 'ligou'
          order by a.id desc limit 1) is distinct from 'automatico' then
    return null;
  end if;
  update public.acesso_usuario set auth_user_id = null, user_id = null, atualizado_em = now()
   where colaborador_id = new.colaborador_id;
  perform public.acesso_auditar('acesso_login', new.colaborador_id::text, 'desligou', null,
    jsonb_build_object('colaborador_id', new.colaborador_id, 'conta', v_conta),
    jsonb_build_object('motivo', 'recebeu papel de administrador: uma pessoa precisa confirmar o login'), 'automatico');
  return null;
end;
$function$
;

-- acesso_pode(p_entidade text, p_acao text, p_alvo uuid, p_time text, p_sistema text, p_escopo text)

CREATE OR REPLACE FUNCTION public.acesso_pode(p_entidade text, p_acao text, p_alvo uuid DEFAULT NULL::uuid, p_time text DEFAULT NULL::text, p_sistema text DEFAULT NULL::text, p_escopo text DEFAULT 'P'::text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_sistema text := coalesce(nullif(btrim(coalesce(p_sistema, '')), ''), nullif(btrim(coalesce(p_entidade, '')), ''));
  v_eu      uuid := public.acesso_meu_colaborador_id();
  v_time    text;
begin
  if p_entidade is null or btrim(p_entidade) = '' or p_acao is null or btrim(p_acao) = '' then
    raise exception 'acesso_pode_sem_entidade_ou_acao' using errcode = '22023';
  end if;
  if public.acesso_tem_papel('*', v_sistema) or public.acesso_tem_papel('admin', v_sistema) then
    return true;
  end if;
  if v_eu is null then
    return false;                                   -- sem conta valida: negado
  end if;
  if p_escopo = 'P' then
    return p_alvo is not null and p_alvo = v_eu;
  end if;
  if p_escopo = 'T' then
    select u.time_id into v_time from public.acesso_usuario u where u.colaborador_id = v_eu;
    return v_time is not null and (p_time is null or p_time = v_time);
  end if;
  if p_escopo = 'D' then
    return exists (
      select 1 from public.acesso_delegacao d
        join public.acesso_usuario dono on dono.colaborador_id = d.de_colaborador
                                       and dono.ativo
                                       and (dono.valido_ate is null or dono.valido_ate > now())
       where d.para_colaborador = v_eu
         and d.de_colaborador = p_alvo
         and d.revogada_em is null
         and now() between d.inicio and d.fim);
  end if;
  raise exception 'acesso_pode_escopo_invalido: %', p_escopo using errcode = '22023';
end;
$function$
;

-- evento_destino_ligou()

CREATE OR REPLACE FUNCTION public.evento_destino_ligou()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.ativo and (tg_op = 'INSERT' or not old.ativo or not new.tipos <@ old.tipos) then
    new.ligado_em := now();
  end if;
  return new;
end;
$function$
;

-- evento_inbox_ao_receber()

CREATE OR REPLACE FUNCTION public.evento_inbox_ao_receber()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  begin
    perform public.evento_inbox_processar(new.evento_id, null);
  exception when others then
    null;                                     -- erro ja em evento_inbox_erros
  end;
  return null;
end;
$function$
;

-- evento_inbox_processar(p_evento_id uuid, p_processar text)

CREATE OR REPLACE FUNCTION public.evento_inbox_processar(p_evento_id uuid, p_processar text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  i         public.evento_inbox%rowtype;
  v_fn      text := coalesce(
                 nullif(btrim(coalesce(p_processar, '')), ''),
                 case when to_regprocedure('public.eventos_tratador_do_sistema(uuid)') is not null
                      then 'public.eventos_tratador_do_sistema'
                      else 'public.tarefas_processar_evento' end);
  v_ret     jsonb;
begin
  select * into i from public.evento_inbox where evento_id = p_evento_id;
  if not found or i.processado_em is not null then
    return null;
  end if;
  -- Sem a funcao (sistema sem tratador em SQL, ou copia do kit sem o tarefas):
  -- o evento fica na inbox para o tratador futuro. Nao e erro do emissor.
  -- O tratador do kit tem 4 argumentos (id, tipo, origem, dados), todos ja
  -- lidos da linha em `i`; a assinatura de 1 argumento nunca existiu.
  if to_regprocedure(v_fn || case when v_fn = 'public.tarefas_processar_evento'
                                  then '(uuid,text,text,jsonb)' else '(uuid)' end) is null then
    update public.evento_inbox set motivo = 'sem_tratador'
     where evento_id = p_evento_id and motivo is distinct from 'sem_tratador';
    return null;
  end if;
  begin
    -- Quem assinou vai junto, para qualquer tratador: o motor só dá papel de acesso a alguém
    -- se foi o Departamento Pessoal (0.23.3). Falhou, a configuração volta com o resto.
    perform set_config('promo_tarefas.remetente', coalesce(i.remetente, ''), true);
    if v_fn = 'public.tarefas_processar_evento' then
      -- Os ids universais entram nas regras como campos de `dados` (mesma
      -- mescla que a edge tarefas-inbox faz em inbox.ts); os de `dados` vencem. A hora
      -- do fato vai em `_ocorrido_em` (0.23.3), para o motor saber o que veio antes.
      v_ret := public.tarefas_processar_evento(p_evento_id, i.tipo, i.origem, coalesce(i.ids, '{}'::jsonb) || coalesce(i.dados, '{}'::jsonb)
                 - '_historico' || jsonb_strip_nulls(jsonb_build_object('_ocorrido_em', i.ocorrido_em,
                                                       '_historico', case when i.historico then true end)));
    else
      execute format('select to_jsonb(%s($1))', v_fn) into v_ret using p_evento_id;
    end if;
    perform set_config('promo_tarefas.remetente', '', true);
  exception when others then
    insert into public.evento_inbox_erros (evento_id, tipo, erro)
    values (i.evento_id, i.tipo, left(SQLERRM, 2000))
    on conflict (evento_id) do update
      set erro = excluded.erro,
          tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(),
          resolvido_em = null;
    -- Agora ha quem trate, e falhou: o motivo passa a ser o erro.
    update public.evento_inbox set motivo = null where evento_id = p_evento_id and motivo is not null;
    return null;
  end;
  -- Falha em parte (0.23.3): o tratador do sistema fez o que deu e devolveu
  -- {"falhas": [{"efeito": "venda", "erro": "..."}]}. O que deu certo fica; o evento segue aberto e
  -- volta inteiro ao tratador, que por isso tem de aguentar repetir o que ja fez. As falhas do kit
  -- de tarefas nao vem por aqui: ele guarda e refaz as dele (tarefa_inbox_erros).
  if jsonb_typeof(v_ret) = 'object' and jsonb_typeof(v_ret->'falhas') = 'array' and jsonb_array_length(v_ret->'falhas') > 0 then
    insert into public.evento_inbox_erros (evento_id, tipo, erro)
    select i.evento_id, i.tipo, left(string_agg(coalesce(f->>'efeito', '?') || ': ' || coalesce(f->>'erro', '?'), ' | '), 2000)
      from jsonb_array_elements(v_ret->'falhas') f
    on conflict (evento_id) do update
      set erro = excluded.erro,
          tentativas = public.evento_inbox_erros.tentativas + 1,
          ultimo_em = now(),
          resolvido_em = null;
    update public.evento_inbox set motivo = null where evento_id = p_evento_id and motivo is not null;
    return v_ret;
  end if;
  update public.evento_inbox_erros set resolvido_em = now()
   where evento_id = p_evento_id and resolvido_em is null;
  if jsonb_typeof(v_ret) = 'object' and v_ret->>'sem_tratador' = 'true' then
    update public.evento_inbox set motivo = 'sem_tratador'
     where evento_id = p_evento_id and motivo is distinct from 'sem_tratador';
    return v_ret;
  end if;
  update public.evento_inbox set processado_em = now(), motivo = null where evento_id = p_evento_id;
  return v_ret;
end;
$function$
;

-- eventos_contrato_ativar(p_tipo text, p_ativo boolean, p_por text)

CREATE OR REPLACE FUNCTION public.eventos_contrato_ativar(p_tipo text, p_ativo boolean, p_por text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_tipo text := nullif(btrim(coalesce(p_tipo, '')), '');
  v_por  text := nullif(btrim(coalesce(p_por, '')), '');
begin
  if v_tipo is null or p_ativo is null then
    raise exception 'parametro_invalido' using errcode = '22023';
  end if;
  if v_por is null then
    raise exception 'quem_mudou_obrigatorio' using errcode = '22023';
  end if;
  if not exists (select 1 from public.contratos_produzidos c where c.tipo = v_tipo) then
    raise exception 'contrato_inexistente: %', v_tipo using errcode = '22023';
  end if;
  update public.contratos_produzidos
     set ativo = p_ativo, ativo_mudou_em = now(), ativo_mudou_por = v_por
   where tipo = v_tipo and ativo is distinct from p_ativo;   -- repetir nao troca quem mudou
  return p_ativo;
end;
$function$
;

-- eventos_cron_valido(p_token text)

CREATE OR REPLACE FUNCTION public.eventos_cron_valido(p_token text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_token is null or length(p_token) < 32 or to_regclass('vault.decrypted_secrets') is null then
    return false;
  end if;
  return exists (
    select 1 from vault.decrypted_secrets s
     where s.name = 'promo_eventos_cron_secret' and s.decrypted_secret = p_token
  );
end;
$function$
;

-- eventos_destino_aceitar_historico(p_nome text, p_aceita boolean)

CREATE OR REPLACE FUNCTION public.eventos_destino_aceitar_historico(p_nome text, p_aceita boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.evento_destinos set aceita_historico = p_aceita where nome = btrim(p_nome) and p_aceita is not null;
  if not found then
    raise exception 'destino_inexistente: %', p_nome using errcode = '22023';
  end if;
  return p_aceita;
end;
$function$
;

-- eventos_destino_ativar(p_nome text, p_ativo boolean)

CREATE OR REPLACE FUNCTION public.eventos_destino_ativar(p_nome text, p_ativo boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_nome text := nullif(btrim(coalesce(p_nome, '')), '');
begin
  if v_nome is null or p_ativo is null then
    raise exception 'parametro_invalido' using errcode = '22023';
  end if;
  if not exists (select 1 from public.evento_destinos d where d.nome = v_nome) then
    raise exception 'destino_inexistente: %', v_nome using errcode = '22023';
  end if;
  update public.evento_destinos set ativo = p_ativo where nome = v_nome;
  return p_ativo;
end;
$function$
;

-- eventos_destino_salvar(p_nome text, p_url text, p_tipos text[], p_segredo_env text, p_ativo boolean, p_max_tentativas integer)

CREATE OR REPLACE FUNCTION public.eventos_destino_salvar(p_nome text, p_url text, p_tipos text[], p_segredo_env text, p_ativo boolean DEFAULT true, p_max_tentativas integer DEFAULT 8)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_nome text := nullif(btrim(coalesce(p_nome, '')), '');
  v_tipo text;
begin
  if v_nome is null then
    raise exception 'nome_obrigatorio' using errcode = '22023';
  end if;
  if p_url is null
     or not (p_url ~ '^https://' or p_url ~ '^http://(localhost|127\.0\.0\.1)(:|/|$)') then
    raise exception 'url_invalida: % (https ou localhost/127.0.0.1)', p_url using errcode = '22023';
  end if;
  if p_tipos is null or cardinality(p_tipos) = 0 then
    raise exception 'tipos_obrigatorios' using errcode = '22023';
  end if;
  foreach v_tipo in array p_tipos loop
    if v_tipo is null or (v_tipo <> '*' and v_tipo !~ '^[a-z0-9_]+(\.[a-z0-9_]+)+$') then
      raise exception 'tipo_invalido: %', v_tipo using errcode = '22023';
    end if;
  end loop;
  if p_segredo_env is null or p_segredo_env !~ '^PROMO_EVENTOS_[A-Z0-9_]+$' then
    raise exception 'segredo_env_invalido: %', p_segredo_env using errcode = '22023';
  end if;
  if p_max_tentativas is null or p_max_tentativas not between 1 and 20 then
    raise exception 'max_tentativas_invalido: %', p_max_tentativas using errcode = '22023';
  end if;

  insert into public.evento_destinos (nome, url, tipos, segredo_env, ativo, max_tentativas)
  values (v_nome, p_url, p_tipos, p_segredo_env, coalesce(p_ativo, true), p_max_tentativas)
  on conflict (nome) do update set
    url = excluded.url,
    tipos = excluded.tipos,
    segredo_env = excluded.segredo_env,
    ativo = excluded.ativo,
    max_tentativas = excluded.max_tentativas;
  return v_nome;
end;
$function$
;

-- eventos_finalizar(p_evento_id uuid, p_destino text, p_ok boolean, p_erro text)

CREATE OR REPLACE FUNCTION public.eventos_finalizar(p_evento_id uuid, p_destino text, p_ok boolean, p_erro text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_status text;
begin
  update public.outbox_entregas e
     set status = case when p_ok then 'entregue'
                       when e.tentativas >= d.max_tentativas then 'morto'
                       else 'erro' end,
         entregue_em = case when p_ok then now() else e.entregue_em end,
         ultimo_erro = case when p_ok then null else left(coalesce(p_erro, 'desconhecido'), 1000) end,
         proxima_tentativa_em = case when p_ok or e.tentativas >= d.max_tentativas then e.proxima_tentativa_em
                                     else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,
         reservado_em = null
    from public.evento_destinos d
   where d.nome = e.destino and e.evento_id = p_evento_id and e.destino = p_destino
     and e.status = 'enviando'                         -- só quem reservou finaliza
  returning e.status into v_status;
  return v_status;                                     -- null = não estava reservada
end;
$function$
;

-- eventos_publicar(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer)

CREATE OR REPLACE FUNCTION public.eventos_publicar(p_tipo text, p_origem text, p_dados jsonb DEFAULT '{}'::jsonb, p_ids jsonb DEFAULT '{}'::jsonb, p_chave_unica text DEFAULT NULL::text, p_versao integer DEFAULT 1)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select public.eventos_publicar_em(p_tipo, p_origem, p_dados, p_ids, p_chave_unica, p_versao, null, false)
$function$
;

-- eventos_publicar_em(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer, p_ocorrido_em timestamp with time zone, p_historico boolean)

CREATE OR REPLACE FUNCTION public.eventos_publicar_em(p_tipo text, p_origem text, p_dados jsonb, p_ids jsonb, p_chave_unica text, p_versao integer, p_ocorrido_em timestamp with time zone, p_historico boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id text;
  v_chave text := nullif(btrim(coalesce(p_chave_unica, '')), '');
begin
  -- Sem chave de negócio não há idempotência: publicar assim é o caminho do
  -- pagamento em dobro. Recusar é mais barato que descobrir depois.
  if v_chave is null then
    raise exception 'chave_negocio_obrigatoria: %', p_tipo using errcode = '22023';
  end if;
  if p_versao is null or p_versao < 1 then
    raise exception 'versao_invalida: % v%', p_tipo, p_versao using errcode = '22023';
  end if;

  -- Sem destino ativo que assine o tipo não há o que entregar: registrar a
  -- tentativa e sair SEM gravar na outbox (era aqui que o evento se perdia em
  -- silêncio). Devolve 'sem_destino_ativo'; o motivo fica em
  -- evento_publicacao_falha e aparece na coluna `sem_destino` de evento_fila_saude
  -- e como linha `motivo = 'sem_destino'` da mesma view.
  if not exists (
    select 1 from public.evento_destinos d
     where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos))
  ) then
    -- A mesma chave é o mesmo fato (0.23.4): conta a repetição e guarda a primeira tentativa.
    update public.evento_publicacao_falha f set repeticoes = f.repeticoes + 1, ultima_em = now()
     where f.tipo = p_tipo and f.chave_negocio = v_chave and f.motivo = 'sem_destino'
       and f.republicado_em is null and f.dados is not null;
    if not found then
      insert into public.evento_publicacao_falha (tipo, chave_negocio, origem, motivo, versao, dados, ids)
      values (p_tipo, v_chave, p_origem, 'sem_destino', p_versao,
              coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb));
    end if;
    raise warning 'sem_destino_ativo: %', p_tipo;
    return 'sem_destino_ativo';
  end if;

  insert into public.outbox (tipo, versao, origem, dados, ids, chave_unica, ocorrido_em, historico)
  values (p_tipo, p_versao, p_origem, coalesce(p_dados, '{}'::jsonb), coalesce(p_ids, '{}'::jsonb), v_chave,
          coalesce(p_ocorrido_em, now()), coalesce(p_historico, false))
  on conflict (tipo, chave_unica) where chave_unica is not null do nothing
  returning evento_id::text into v_id;

  if v_id is null then
    select o.evento_id::text into v_id from public.outbox o
      where o.tipo = p_tipo and o.chave_unica = v_chave;
    return v_id;                                       -- já publicado: nada novo a entregar
  end if;

  insert into public.outbox_entregas (evento_id, destino)
  select v_id::uuid, d.nome
    from public.evento_destinos d
   where d.ativo and (p_tipo = any (d.tipos) or '*' = any (d.tipos));
  return v_id;
end;
$function$
;

-- eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb, p_processar text)

CREATE OR REPLACE FUNCTION public.eventos_receber(p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb, p_processar text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_novo boolean;
begin
  -- Teste de rota (4.3): prova assinatura e caminho, nao e fato de negocio. Fica
  -- na inbox ja processado, para nenhum tratador (nem o de tarefas) o enxergar.
  if p_tipo = 'kit.rota.teste' then
    insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, processado_em)
    values (p_evento_id, p_tipo, p_origem, p_ocorrido_em, coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb), now())
    on conflict (evento_id) do nothing;
    return found;
  end if;
  -- Papel de acesso só entra dizendo que foi o DP que assinou (0.23.3). A recusa vem ANTES de guardar:
  -- guardado e recusado depois, quem mandou recebia "ok", não tentava de novo, e a pessoa ficava com
  -- o acesso que o DP tirou. Acontece com função de borda antiga e banco novo.
  if p_tipo in ('acesso.provisionar', 'acesso.revogar')
     and coalesce(current_setting('promo_eventos.remetente', true), '') <> 'dp' then
    raise exception 'acesso_so_pelo_dp' using errcode = '42501',
      hint = 'suba as funções de borda da 0.23.3 e cadastre PROMO_EVENTOS_DE_DP antes de aplicar o banco';
  end if;
  insert into public.evento_inbox (evento_id, tipo, origem, ocorrido_em, ids, dados, remetente, historico)
  values (p_evento_id, p_tipo, p_origem, p_ocorrido_em, coalesce(p_ids, '{}'::jsonb), coalesce(p_dados, '{}'::jsonb),
          nullif(current_setting('promo_eventos.remetente', true), ''),
          coalesce(current_setting('promo_eventos.historico', true), '') = 'sim')
  on conflict (evento_id) do nothing;
  v_novo := found;
  -- O gatilho da caixa ja tratou o aviso na hora. Se falhou, nao repete no mesmo instante (0.23.3): o
  -- tratador rodaria duas vezes a cada falha. Volta por eventos_reprocessar_erros.
  if v_novo and (p_processar is not null
                 or not exists (select 1 from public.evento_inbox_erros x where x.evento_id = p_evento_id)) then
    begin
      perform public.evento_inbox_processar(p_evento_id, p_processar);
    exception when others then
      -- O recebimento nao pode morrer com o processamento: o remetente tentaria de
      -- novo um evento que ja esta gravado. O erro fica em evento_inbox_erros e o
      -- reprocessamento (eventos_reprocessar_entrada) volta a tentar.
      null;
    end;
  end if;
  return v_novo;
end;
$function$
;

-- eventos_receber_historico(p_remetente text, p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.eventos_receber_historico(p_remetente text, p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_novo boolean;
begin
  if p_tipo like 'acesso.%' then
    raise exception 'acesso_nao_vai_como_historico' using errcode = '22023';
  end if;
  if p_ocorrido_em is null then
    raise exception 'historico_sem_data' using errcode = '22023';   -- sem a data original, passaria por atual
  end if;
  perform set_config('promo_eventos.historico', 'sim', true);
  v_novo := public.eventos_receber_identificado(p_remetente, p_evento_id, p_tipo, p_origem, p_ocorrido_em, p_ids, p_dados);
  perform set_config('promo_eventos.historico', '', true);
  return v_novo;
end;
$function$
;

-- eventos_receber_identificado(p_remetente text, p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.eventos_receber_identificado(p_remetente text, p_evento_id uuid, p_tipo text, p_origem text, p_ocorrido_em timestamp with time zone, p_ids jsonb, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_novo boolean;
begin
  perform set_config('promo_eventos.remetente', coalesce(p_remetente, ''), true);
  v_novo := public.eventos_receber(p_evento_id, p_tipo, p_origem, p_ocorrido_em, p_ids, p_dados);
  perform set_config('promo_eventos.remetente', '', true);
  return v_novo;
end;
$function$
;

-- eventos_reenfileirar(p_evento_id uuid, p_destino text)

CREATE OR REPLACE FUNCTION public.eventos_reenfileirar(p_evento_id uuid, p_destino text DEFAULT NULL::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_n int;
begin
  update public.outbox_entregas e
     set status = 'pendente',
         tentativas = 0,
         proxima_tentativa_em = now(),
         reservado_em = null
   where e.evento_id = p_evento_id
     and (p_destino is null or e.destino = p_destino)
     and e.status in ('erro', 'morto');
  get diagnostics v_n = row_count;
  return v_n;
end;
$function$
;

-- eventos_reenviar_janela(p_destino text, p_de timestamp with time zone, p_ate timestamp with time zone)

CREATE OR REPLACE FUNCTION public.eventos_reenviar_janela(p_destino text, p_de timestamp with time zone, p_ate timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_n int;
begin
  if p_destino is null or p_de is null or p_ate is null or p_de > p_ate then
    raise exception 'janela_invalida' using errcode = '22023';
  end if;
  update public.outbox_entregas e
     set status = 'pendente',
         tentativas = 0,
         proxima_tentativa_em = now(),
         reservado_em = null,
         entregue_em = null,
         ultimo_erro = 'reenvio_janela'
   where e.destino = p_destino
     and e.status = 'entregue'
     and e.entregue_em >= p_de and e.entregue_em <= p_ate;
  get diagnostics v_n = row_count;
  return v_n;
end;
$function$
;

-- eventos_reprocessar_entrada(p_evento_id uuid)

CREATE OR REPLACE FUNCTION public.eventos_reprocessar_entrada(p_evento_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (select 1 from public.evento_inbox i where i.evento_id = p_evento_id) then
    return false;
  end if;
  update public.evento_inbox i set processado_em = null
   where i.evento_id = p_evento_id and i.processado_em is not null;
  -- Processa na hora; se o tratador falhar de novo, o erro volta para
  -- evento_inbox_erros com a tentativa somada e o evento fica sem processado_em.
  perform public.evento_inbox_processar(p_evento_id, null);
  return true;
end;
$function$
;

-- eventos_reprocessar_erros(p_limite integer)

CREATE OR REPLACE FUNCTION public.eventos_reprocessar_erros(p_limite integer DEFAULT 50)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid;
  v_n int := 0;
begin
  for v_id in
    select x.evento_id
      from public.evento_inbox_erros x
      join public.evento_inbox i on i.evento_id = x.evento_id and i.processado_em is null
     where x.resolvido_em is null and x.tentativas < 12 and x.tipo not like 'acesso.%'
       and x.ultimo_em + least(interval '5 minutes' * power(2, x.tentativas - 1), interval '6 hours') <= now()
     order by x.ultimo_em
     limit p_limite
     for update of x skip locked
  loop
    perform public.evento_inbox_processar(v_id, null);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$function$
;

-- eventos_reprocessar_sem_tratador(p_tipo text, p_desde timestamp with time zone, p_limite integer)

CREATE OR REPLACE FUNCTION public.eventos_reprocessar_sem_tratador(p_tipo text DEFAULT NULL::text, p_desde timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limite integer DEFAULT 200)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid;
  v_n  integer := 0;
begin
  for v_id in
    select i.evento_id from public.evento_inbox i
     where i.processado_em is null and i.motivo = 'sem_tratador'
       and (p_tipo is null or i.tipo = p_tipo)
       and (p_desde is null or i.recebido_em >= p_desde)
     order by i.recebido_em, i.evento_id
     limit greatest(coalesce(p_limite, 200), 0)
  loop
    perform public.evento_inbox_processar(v_id, null);
    if exists (select 1 from public.evento_inbox i where i.evento_id = v_id and i.processado_em is not null) then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end;
$function$
;

-- eventos_republicar(p_tipo text, p_limite integer, p_historico boolean)

CREATE OR REPLACE FUNCTION public.eventos_republicar(p_tipo text, p_limite integer, p_historico boolean)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r record;
  v_id text;
  v_n int := 0;
  v_ja_publicado boolean;
  v_historico boolean;
  v_presos text;
  v_retidos int := 0;
  v_motivo text;
begin
  if p_limite is null or p_limite < 1 then
    raise exception 'limite_invalido' using errcode = '22023';
  end if;
  for r in
    select f.id, f.tipo, f.origem, f.dados, f.ids, f.chave_negocio, f.versao, f.criado_em
      from public.evento_publicacao_falha f
     where f.motivo = 'sem_destino'
       and f.republicado_em is null
       and f.dados is not null
       and (p_tipo is null or f.tipo = p_tipo)
       and exists (select 1 from public.evento_destinos d
                    where d.ativo and (f.tipo = any (d.tipos) or '*' = any (d.tipos)))
     order by f.id
       for update of f skip locked
  loop
    exit when v_n >= p_limite;                         -- o que ficou retido não gasta o limite
    v_ja_publicado := exists (select 1 from public.outbox o where o.tipo = r.tipo and o.chave_unica = r.chave_negocio);
    select coalesce(p_historico, bool_or(r.criado_em < coalesce(d.ligado_em, d.criado_em))),
           string_agg(d.nome, ', ') filter (where not d.aceita_historico)
      into v_historico, v_presos
      from public.evento_destinos d
     where d.ativo and (r.tipo = any (d.tipos) or '*' = any (d.tipos));
    if v_historico and not v_ja_publicado and (v_presos is not null or r.tipo like 'acesso.%') then
      v_retidos := v_retidos + 1;
      v_motivo := r.tipo || case when r.tipo like 'acesso.%' then ' não vai como histórico' else ', destino sem aceita_historico: ' || v_presos end;
      continue;
    end if;
    -- 0.23.3: a hora do fato e a da primeira tentativa, nao a de agora. Quem recebe decide por
    -- ela o que veio antes: com a hora de agora, um "na fila" antigo passaria por mais novo
    -- que o "entregue" que ja saiu, e abriria uma tarefa que nunca fecha.
    v_id := public.eventos_publicar_em(r.tipo, r.origem, r.dados, r.ids, r.chave_negocio, coalesce(r.versao, 1), r.criado_em, v_historico);
    -- 0.19.30: o retorno e texto; 'sem_destino_ativo' nao conta como republicado.
    if v_id is not null and v_id <> 'sem_destino_ativo' then
      update public.evento_publicacao_falha
         set republicado_em = now(), evento_id = v_id::uuid
       where id = r.id;
      v_n := v_n + 1;
    end if;
  end loop;
  if v_retidos > 0 then
    raise warning 'historico_retido: % aviso(s) seguem guardados (ex.: %)', v_retidos, v_motivo;
  end if;
  return v_n;
end;
$function$
;

-- eventos_republicar_como_atual(p_tipo text, p_limite integer)

CREATE OR REPLACE FUNCTION public.eventos_republicar_como_atual(p_tipo text, p_limite integer DEFAULT 500)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ select public.eventos_republicar(p_tipo, p_limite, false) $function$
;

-- eventos_republicar_sem_destino(p_tipo text, p_limite integer)

CREATE OR REPLACE FUNCTION public.eventos_republicar_sem_destino(p_tipo text DEFAULT NULL::text, p_limite integer DEFAULT 500)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ select public.eventos_republicar(p_tipo, p_limite, null) $function$
;

-- eventos_reservar_lote(p_limite integer)

CREATE OR REPLACE FUNCTION public.eventos_reservar_lote(p_limite integer DEFAULT 25)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v jsonb;
begin
  with vez as (
    select e.evento_id, e.destino
      from public.outbox_entregas e
      join public.evento_destinos d on d.nome = e.destino and d.ativo
      join public.outbox o on o.evento_id = e.evento_id and (d.aceita_historico or not o.historico)
     where (e.status in ('pendente', 'erro') and e.proxima_tentativa_em <= now())
        or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')
     order by e.proxima_tentativa_em
     limit greatest(coalesce(p_limite, 25), 1)
       for update of e skip locked
  ), reservadas as (
    update public.outbox_entregas e
       set status = 'enviando', tentativas = e.tentativas + 1, reservado_em = now()
      from vez
     where e.evento_id = vez.evento_id and e.destino = vez.destino
    returning e.evento_id, e.destino, e.tentativas
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'evento_id', r.evento_id,
           'destino', r.destino,
           'tentativas', r.tentativas,
           'url', d.url,
           'segredo_env', d.segredo_env,
           'nome_chave', d.nome_chave,
           'envelope', jsonb_build_object(
             'evento_id', o.evento_id, 'tipo', o.tipo, 'versao', o.versao, 'origem', o.origem,
             'ocorrido_em', o.ocorrido_em, 'ids', o.ids, 'dados', o.dados)
             || case when o.historico then '{"historico": true}'::jsonb else '{}'::jsonb end
         ) order by o.ocorrido_em), '[]'::jsonb)
    into v
    from reservadas r
    join public.outbox o on o.evento_id = r.evento_id
    join public.evento_destinos d on d.nome = r.destino;
  return v;
end;
$function$
;

-- eventos_rota_testar(p_origem text, p_destino text)

CREATE OR REPLACE FUNCTION public.eventos_rota_testar(p_origem text, p_destino text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  d        record;
  v_origem text := nullif(btrim(coalesce(p_origem, '')), '');
  v_id     uuid;
  v_ret    jsonb := '[]'::jsonb;
begin
  if v_origem is null then
    raise exception 'origem_obrigatoria' using errcode = '22023';
  end if;
  if p_destino is not null
     and not exists (select 1 from public.evento_destinos x where x.nome = p_destino) then
    raise exception 'destino_inexistente: %', p_destino using errcode = '22023';
  end if;
  for d in
    select x.nome, x.ativo from public.evento_destinos x
     where p_destino is null or x.nome = p_destino
     order by x.nome
  loop
    if not d.ativo then
      v_ret := v_ret || jsonb_build_object('destino', d.nome, 'resultado', 'desligado');
      continue;
    end if;
    v_id := null;
    select o.evento_id into v_id
      from public.outbox o
      join public.outbox_entregas e on e.evento_id = o.evento_id
     where o.tipo = 'kit.rota.teste' and e.destino = d.nome
       and e.status in ('pendente', 'enviando', 'erro')
     limit 1;
    if v_id is not null then
      -- Teste anterior parado em erro (esperando a vez): tenta de novo AGORA e
      -- limpa o motivo antigo, senao quem acabou de consertar a rota continuaria
      -- vendo `falhando` ate a proxima tentativa. As tentativas nao zeram.
      update public.outbox_entregas e
         set status = 'pendente', proxima_tentativa_em = now(), ultimo_erro = null
       where e.evento_id = v_id and e.destino = d.nome and e.status = 'erro';
      v_ret := v_ret || jsonb_build_object('destino', d.nome, 'resultado', 'em_andamento', 'evento_id', v_id);
      continue;
    end if;
    v_id := gen_random_uuid();
    -- correlacao_id: recebedor em envelope v2 recusa aviso sem ela.
    insert into public.outbox (evento_id, tipo, versao, origem, ids, dados, chave_unica)
    values (v_id, 'kit.rota.teste', 1, v_origem,
            jsonb_build_object('rota_teste_id', v_id::text, 'correlacao_id', v_id::text),
            jsonb_build_object('destino', d.nome),
            'rota:' || d.nome || ':' || v_id::text);
    insert into public.outbox_entregas (evento_id, destino) values (v_id, d.nome);
    v_ret := v_ret || jsonb_build_object('destino', d.nome, 'resultado', 'enfileirado', 'evento_id', v_id);
  end loop;
  return v_ret;
end;
$function$
;

-- eventos_segredo_destino(p_nome text)

CREATE OR REPLACE FUNCTION public.eventos_segredo_destino(p_nome text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v text;
begin
  if p_nome is null or p_nome !~ '^PROMO_EVENTOS_[A-Z0-9_]+$'
     or to_regclass('vault.decrypted_secrets') is null
     or not exists (select 1 from public.evento_destinos d where d.segredo_env = p_nome) then
    return null;
  end if;
  select s.decrypted_secret into v
    from vault.decrypted_secrets s
   where s.name = lower(p_nome)
   limit 1;
  return v;
end;
$function$
;

-- promo_tarefas_agenda_saude()

CREATE OR REPLACE FUNCTION public.promo_tarefas_agenda_saude()
 RETURNS TABLE(nome text, agendado boolean, ativo boolean, ultima_execucao timestamp with time zone, ultimo_status text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_jobs constant text[] := array['promo-tarefas-varrer-atrasos', 'promo-tarefas-robos'];
  v_historico text := 'null::timestamptz, null::text';
  v_juncao text := '';
begin
  if not exists (select 1 from pg_catalog.pg_extension e where e.extname = 'pg_cron')
     or pg_catalog.to_regclass('cron.job') is null then
    return query select u, false, false, null::timestamptz, null::text
                   from pg_catalog.unnest(v_jobs) as u;
    return;
  end if;
  if pg_catalog.to_regclass('cron.job_run_details') is not null then
    v_historico := 'r.start_time, r.status::text';
    v_juncao := 'left join lateral (select d.start_time, d.status from cron.job_run_details d
                                     where d.jobid = j.jobid order by d.runid desc limit 1) r on true';
  end if;
  return query execute
    'select u, j.jobid is not null, coalesce(j.active, false), ' || v_historico || '
       from pg_catalog.unnest($1) as u
       left join lateral (select c.jobid, c.active from cron.job c
                           where c.jobname = u and c.database = pg_catalog.current_database()
                           order by c.active desc, c.jobid desc limit 1) j on true ' || v_juncao
    using v_jobs;
end;
$function$
;

-- tarefas_abrir_papel_vago(p_papel text, p_escopo text, p_sistema_papel text, p_sistema text, p_time_id text, p_evento_id uuid)

CREATE OR REPLACE FUNCTION public.tarefas_abrir_papel_vago(p_papel text, p_escopo text, p_sistema_papel text, p_sistema text, p_time_id text, p_evento_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id     uuid;
  v_coord  text := public.tarefas_config('papel_coordenador', '"coordenador"'::jsonb) #>> '{}';
  v_sla    numeric := (public.tarefas_config('papel_vago_sla_horas_uteis', '4'::jsonb) #>> '{}')::numeric;
  v_resp   jsonb := '{}'::jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('promo_tarefas:papel_vago:' || p_escopo || ':' || p_papel, 0));
  -- Vaga cuja tarefa alguém já fechou (cancelou) não segura a próxima.
  update public.tarefa_papeis_vagos pv set fechada_em = now()
   where pv.papel = p_papel and pv.escopo = p_escopo and pv.fechada_em is null
     and exists (select 1 from public.tarefas t where t.id = pv.tarefa_id and t.status in ('done', 'cancelled'));
  select pv.tarefa_id into v_id from public.tarefa_papeis_vagos pv
   where pv.papel = p_papel and pv.escopo = p_escopo and pv.fechada_em is null;
  if v_id is not null then
    return v_id;
  end if;

  if v_coord is not null and v_coord <> p_papel then
    v_resp := public.tarefas_resolver_responsavel(
      jsonb_build_object('tipo', 'papel', 'papel', v_coord, 'departamento_id', p_time_id), '{}'::jsonb, p_time_id);
  end if;
  insert into public.tarefas (
    sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, status, prioridade,
    prazo, sla_horas_uteis, origem_evento_id, conclusao, evento_conclusao, chave_idempotencia
  ) values (
    p_sistema, 'papel_vago',
    'Papel ' || p_papel || ' sem ocupante: definir responsável',
    'Uma regra ou robô pediu o papel ' || p_papel
      || case when p_escopo <> '*' then ' do time ' || p_escopo else '' end
      || ' e ninguém disponível o ocupa. A tarefa ficou na fila do time. Esta fecha sozinha quando o papel'
      || ' ganhar ocupante (acesso.provisionar ou colaborador.atualizado).',
    nullif(v_resp->>'colaborador_id', '')::uuid,
    case when v_resp ? 'colaborador_id' and v_resp->>'colaborador_id' is not null then 'papel' else 'fila' end,
    p_time_id, 'todo', 'high',
    public.tarefas_prazo_horas_uteis(now(), v_sla), v_sla, p_evento_id,
    'por_evento', 'acesso.provisionar',
    'papel_vago:' || p_escopo || ':' || p_papel || ':' || coalesce(p_evento_id::text, gen_random_uuid()::text)
  )
  on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing
  returning id into v_id;
  if v_id is not null then
    insert into public.tarefa_papeis_vagos (tarefa_id, papel, escopo, sistema) values (v_id, p_papel, p_escopo, p_sistema_papel);
  end if;
  return v_id;
end;
$function$
;

-- tarefas_ajustar_para_janela(p_instante timestamp with time zone, p_feriados date[], p_abre time without time zone, p_fecha time without time zone, p_fuso text)

CREATE OR REPLACE FUNCTION public.tarefas_ajustar_para_janela(p_instante timestamp with time zone, p_feriados date[] DEFAULT '{}'::date[], p_abre time without time zone DEFAULT '08:00:00'::time without time zone, p_fecha time without time zone DEFAULT '18:00:00'::time without time zone, p_fuso text DEFAULT 'America/Sao_Paulo'::text)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_local timestamp;
  v_dia   date;
  v_hora  time;
begin
  if p_instante is null then
    return null;
  end if;
  if p_abre is null or p_fecha is null or p_abre >= p_fecha or p_fuso is null then
    raise exception 'janela_invalida: % a % (%)', p_abre, p_fecha, p_fuso using errcode = '22023';
  end if;
  v_local := p_instante at time zone p_fuso;
  v_dia := v_local::date;
  v_hora := v_local::time;
  if public.tarefas_dia_util(v_dia, p_feriados) then
    if v_hora >= p_abre and v_hora < p_fecha then
      return p_instante;
    end if;
    if v_hora < p_abre then
      return (v_dia + p_abre) at time zone p_fuso;
    end if;
  end if;
  return (public.tarefas_proximo_dia_util(v_dia + 1, p_feriados) + p_abre) at time zone p_fuso;
end;
$function$
;

-- tarefas_andar_dias_uteis(p_dia date, p_n integer, p_sentido integer, p_feriados date[])

CREATE OR REPLACE FUNCTION public.tarefas_andar_dias_uteis(p_dia date, p_n integer, p_sentido integer, p_feriados date[])
 RETURNS date
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_dia    date := p_dia;
  v_falta  integer := p_n;
  v_voltas integer := 0;
begin
  if p_dia is null or p_n is null then
    return null;
  end if;
  if p_n < 0 or p_n > 3700 or p_sentido not in (1, -1) then
    raise exception 'dias_uteis_fora_da_faixa: % (sentido %)', p_n, p_sentido using errcode = '22023';
  end if;
  while v_falta > 0 loop
    v_voltas := v_voltas + 1;
    if v_voltas > 11100 then
      raise exception 'sem_dia_util_em_30_anos: %', p_dia using errcode = '22023';
    end if;
    v_dia := v_dia + p_sentido;
    if public.tarefas_dia_util(v_dia, p_feriados) then
      v_falta := v_falta - 1;
    end if;
  end loop;
  return v_dia;
end;
$function$
;

-- tarefas_antes_de_gravar()

CREATE OR REPLACE FUNCTION public.tarefas_antes_de_gravar()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- A coerência coluna × quadro × status (A-02) e os limites (A-05) moram em
  -- tarefas_conferir_coluna (abaixo), que lê a configuração como dono: a coluna
  -- de um quadro que a pessoa não vê (A-03) não pode virar "incoerente" só por isso.
  -- A-08..A-10: responsável escolhido pela pessoa (tela, criar ou trocar) é 'manual';
  -- o que a regra e o robô resolvem eles mesmos gravam (o app não tem GRANT na coluna).
  if current_user in ('authenticated', 'anon')
     and (tg_op = 'INSERT' or new.responsavel_id is distinct from old.responsavel_id) then
    new.responsavel_origem := 'manual';
  end if;
  if tg_op = 'UPDATE' then
    -- "Fechar por evento" só fecha quando o evento chega (ex.: pagamento.efetuado):
    -- ninguém marca feito à mão, nem admin, nem API. Só a função do inbox liga a chave.
    if new.status = 'done' and old.status <> 'done' and old.conclusao = 'por_evento'
       and coalesce(current_setting('promo_tarefas.via_evento', true), '') <> 'sim' then
      raise exception 'tarefa % só conclui pelo evento %', old.id, old.evento_conclusao
        using errcode = 'P0001', hint = 'conclusao_por_evento';
    end if;
    -- Trava do prazo (0.15.1): pelo app (authenticated/anon) so muda quem criou ou o
    -- chefe do responsavel. Servidor (service_role, funcao do dono, regra) passa.
    if new.prazo is distinct from old.prazo
       and current_user in ('authenticated', 'anon')
       and not public.tarefas_pode_mudar_prazo(old.responsavel_id, old.criado_por_id) then
      raise exception 'prazo da tarefa % so muda por quem criou ou pelo chefe do responsavel', old.id
        using errcode = '42501', hint = 'prazo_travado';
    end if;
    if new.status is distinct from old.status then
      new.status_mudou_em := now();
      if new.status = 'doing' and old.iniciada_em is null then new.iniciada_em := now(); end if;
      if new.status in ('done', 'cancelled') then
        -- Troca direta entre done e cancelled: a data e a da NOVA transicao, nao a
        -- da anterior (a ponte mede o atraso por ela). Data informada no update vale.
        if old.status in ('done', 'cancelled') and new.concluida_em is not distinct from old.concluida_em then
          new.concluida_em := now();
        end if;
        new.concluida_em := coalesce(new.concluida_em, now());
        new.lembrar_em := null;
        new.avisado_em := null;
      elsif old.status in ('done', 'cancelled') then
        new.concluida_em := null;
      end if;
      if new.status <> 'waiting' then new.motivo_espera := null; end if;
    end if;
    new.versao := old.versao + 1;
    new.updated_at := now();
  end if;
  return new;
end;
$function$
;

-- tarefas_api_atualizar(p_tarefa_id uuid, p_versao bigint, p_patch jsonb, p_autor_id uuid)

CREATE OR REPLACE FUNCTION public.tarefas_api_atualizar(p_tarefa_id uuid, p_versao bigint, p_patch jsonb, p_autor_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  t public.tarefas%rowtype;
  -- coluna_id (A-05): mover de coluna pela API passa pelas MESMAS travas da tela
  -- (coluna_cheia, limite_por_pessoa, coluna_incoerente); sem `status` no patch,
  -- o status é o da coluna de destino.
  -- motivo_cancelamento (A-04) e resultado (A-06) passam pelas travas do gatilho de fechamento.
  v_permitidos constant text[] := array['status','motivo_espera','prioridade','prazo','lembrar_em','descricao','titulo','posicao','coluna_id',
                                        'motivo_cancelamento','resultado'];
  k text;
  v_coluna uuid;
  v_status text;
begin
  select * into t from public.tarefas where id = p_tarefa_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'erro', 'nao_encontrada');
  end if;
  if t.versao <> p_versao then
    return jsonb_build_object('ok', false, 'erro', 'versao_desatualizada', 'versao', t.versao);
  end if;
  for k in select jsonb_object_keys(p_patch) loop
    if not (k = any (v_permitidos)) then
      return jsonb_build_object('ok', false, 'erro', 'campo_nao_permitido', 'campo', k);
    end if;
    if k = any (t.campos_travados) then
      return jsonb_build_object('ok', false, 'erro', 'campo_travado', 'campo', k);
    end if;
  end loop;

  v_coluna := case when p_patch ? 'coluna_id' then nullif(p_patch->>'coluna_id', '')::uuid else t.coluna_id end;
  v_status := coalesce(p_patch->>'status',
                       case when p_patch ? 'coluna_id' and v_coluna is not null
                            then (select c.status from public.tarefa_colunas c where c.id = v_coluna) end,
                       t.status);
  update public.tarefas set
    status        = v_status,
    coluna_id     = v_coluna,
    motivo_espera = case when p_patch ? 'motivo_espera' then p_patch->>'motivo_espera' else motivo_espera end,
    prioridade    = coalesce(p_patch->>'prioridade', prioridade),
    prazo         = case when p_patch ? 'prazo' then (p_patch->>'prazo')::timestamptz else prazo end,
    lembrar_em    = case when p_patch ? 'lembrar_em' then (p_patch->>'lembrar_em')::timestamptz else lembrar_em end,
    descricao     = case when p_patch ? 'descricao' then p_patch->>'descricao' else descricao end,
    titulo        = coalesce(p_patch->>'titulo', titulo),
    posicao       = coalesce((p_patch->>'posicao')::int, posicao),
    motivo_cancelamento = case when p_patch ? 'motivo_cancelamento' then p_patch->>'motivo_cancelamento' else motivo_cancelamento end,
    resultado     = case when p_patch ? 'resultado' then p_patch->>'resultado' else resultado end
  where id = p_tarefa_id
  returning * into t;

  update public.tarefa_eventos set autor_id = p_autor_id
   where tarefa_id = p_tarefa_id and versao = t.versao and autor_id is null;
  return jsonb_build_object('ok', true, 'versao', t.versao);
end;
$function$
;

-- tarefas_api_listar(p_responsavel_id uuid, p_desde_seq bigint)

CREATE OR REPLACE FUNCTION public.tarefas_api_listar(p_responsavel_id uuid, p_desde_seq bigint DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'tarefas', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.prazo nulls last, t.created_at)
        from public.tarefas t
       where t.responsavel_id = p_responsavel_id
         and (t.status not in ('done', 'cancelled') or t.updated_at > now() - interval '30 days')
    ), '[]'::jsonb),
    'eventos', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.seq)
        from (select ev.* from public.tarefa_eventos ev
                join public.tarefas t on t.id = ev.tarefa_id
               where t.responsavel_id = p_responsavel_id and ev.seq > coalesce(p_desde_seq, 0)
               order by ev.seq limit 500) e
    ), '[]'::jsonb),
    'ultimo_seq', (select coalesce(max(ev.seq), 0) from public.tarefa_eventos ev)
  )
$function$
;

-- tarefas_aplicar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_aplicar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id      uuid := coalesce(nullif(p_dados->>'dp_colaborador_id', ''), nullif(p_dados->>'colaborador_id', ''))::uuid;
  v_sistema text := nullif(btrim(p_dados->>'sistema'), '');
  v_papel   text := nullif(btrim(p_dados->>'perfil'), '');
  v_fato    timestamptz := public.tarefas_hora_do_fato(p_dados);
  v_dia     date := public.tarefas_dia_sem_hora(v_fato);          -- 0.23.4: veio só a data
  v_em      timestamptz := coalesce(v_fato, now());
  v_tirado  timestamptz;
  v_duvida  boolean;
  v_n       int;
begin
  if coalesce(current_setting('promo_tarefas.remetente', true), '') <> 'dp' then
    raise exception 'acesso_so_pelo_dp' using errcode = '42501',
      hint = 'acesso.* só entra pelas funções de borda da 0.23.3, com a chave PROMO_EVENTOS_DE_DP';
  end if;
  if v_id is null or v_sistema is null or (p_tipo = 'acesso.provisionar' and v_papel is null) then
    raise exception 'acesso_sem_colaborador_sistema_ou_perfil' using errcode = '22023';
  end if;
  if p_dados->>'_historico' = 'true' then               -- 0.23.4: liberação antiga não pode voltar
    raise exception 'acesso_nao_vai_como_historico' using errcode = '22023';
  end if;
  if '#tudo' in (v_sistema, v_papel) then                 -- reservado para a marca de papel tirado
    raise exception 'acesso_nome_reservado' using errcode = '22023';
  end if;
  if p_tipo = 'acesso.provisionar' then
    -- `colaborador_id` e a pessoa (DP) e `auth_user_id`/`user_id` sao a conta desta
    -- aplicacao (E027). O papel e da pessoa, entao `acesso_papeis.colaborador_id`
    -- segue com o id do DP. A linha nasce pelo evento do DP (que traz e-mail e
    -- situacao); aqui so garantir que ela exista sem apagar o que ja veio.
    insert into public.acesso_usuario (colaborador_id, dp_colaborador_id, email)
    values (v_id, v_id, '') on conflict (colaborador_id) do
      update set dp_colaborador_id = coalesce(public.acesso_usuario.dp_colaborador_id, excluded.dp_colaborador_id);
    -- 0.23.3: liberação mais velha que a retirada (deste papel, do sistema todo ou da pessoa) não
    -- religa nada. Linha tirada antes desta versão não tem a hora do fato: vale a da gravação.
    -- 0.23.4: só religa a que for comprovadamente mais nova. Sem data, no mesmo instante ou no mesmo
    -- dia sem ganhar na hora, fica sem o papel, e quem administra recebe a tarefa de conferir.
    if v_dia is not null then
      v_em := v_dia::timestamp at time zone 'America/Sao_Paulo';
    end if;
    select max(coalesce(p.fato_em, p.atualizado_em)) into v_tirado from public.acesso_papeis p
     where p.colaborador_id = v_id and not p.ativo and p.sistema in (v_sistema, '#tudo') and p.papel in (v_papel, '#tudo');
    if v_tirado >= v_em or (v_tirado is not null and v_fato is null) then
      v_duvida := v_fato is null
        or (v_tirado at time zone 'America/Sao_Paulo')::date = (v_em at time zone 'America/Sao_Paulo')::date;
      if v_duvida then
        perform public.tarefas_avisar_acesso(p_evento_id, v_id, v_sistema, v_papel);
      end if;
      return jsonb_build_object('colaborador_id', v_id, 'papel', v_papel, 'aplicado', false,
        'motivo', case when v_duvida then 'acesso_em_duvida' else 'evento_mais_velho' end);
    end if;
    insert into public.acesso_papeis as p (colaborador_id, sistema, papel, ativo, desde, valido_ate, origem_evento_id, fato_em)
    values (v_id, v_sistema, v_papel, true,
            nullif(p_dados #>> '{vigencia,inicio}', '')::timestamptz,
            nullif(p_dados #>> '{vigencia,fim}', '')::timestamptz, p_evento_id,
            case when v_fato is not null then v_em end)          -- sem data, qualquer retirada vence
    on conflict (colaborador_id, sistema, papel) do update set
      ativo = true, desde = excluded.desde, valido_ate = excluded.valido_ate,
      origem_evento_id = excluded.origem_evento_id, atualizado_em = now(), fato_em = excluded.fato_em
    where not p.ativo or p.fato_em is null or p.fato_em <= excluded.fato_em;
    get diagnostics v_n = row_count;
    return jsonb_strip_nulls(jsonb_build_object('colaborador_id', v_id, 'papel', v_papel, 'aplicado', v_n > 0,
      'motivo', case when v_n = 0 then 'evento_mais_velho' end));
  end if;
  -- 0.23.4: retirada sem hora vence a liberação do mesmo dia; empate também tira. Nos dois casos não
  -- dá para saber qual foi a última: fica sem o papel, com tarefa para conferir.
  v_em := public.tarefas_hora_da_retirada(v_em);
  select count(*) > 0, greatest(v_em, max(p.fato_em)) into v_duvida, v_em from public.acesso_papeis p
   where p.colaborador_id = v_id and p.sistema = v_sistema and (v_papel is null or p.papel = v_papel) and p.ativo
     and (p.fato_em = v_em or (p.fato_em at time zone 'America/Sao_Paulo')::date = v_dia);
  update public.acesso_papeis set ativo = false, atualizado_em = now(), origem_evento_id = p_evento_id, fato_em = v_em
   where colaborador_id = v_id and sistema = v_sistema and (v_papel is null or papel = v_papel) and ativo
     and (fato_em is null or fato_em <= v_em);
  get diagnostics v_n = row_count;
  perform public.tarefas_marcar_papel_tirado(v_id, v_sistema, coalesce(v_papel, '#tudo'), p_evento_id, v_em);
  if v_duvida then
    perform public.tarefas_avisar_acesso(p_evento_id, v_id, v_sistema, v_papel);
  end if;
  return jsonb_strip_nulls(jsonb_build_object('colaborador_id', v_id, 'papel', v_papel, 'revogados', v_n));
end;
$function$
;

-- tarefas_aplicar_carteira(p_evento_id uuid, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_aplicar_carteira(p_evento_id uuid, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_empresa text := coalesce(nullif(p_dados->>'singu_empresa_id', ''), nullif(p_dados->>'empresa_id', ''));
  v_vend    uuid := nullif(p_dados->>'vendedor_colaborador_id', '')::uuid;
  v_em      timestamptz := coalesce(nullif(p_dados->>'transferida_em', '')::timestamptz, public.tarefas_hora_do_fato(p_dados), now());
  v_n       int;
begin
  if v_empresa is null then
    raise exception 'carteira_sem_empresa' using errcode = '22023';
  end if;
  insert into public.tarefa_carteira (singu_empresa_id, vendedor_colaborador_id, transferida_em, origem_evento_id)
  values (v_empresa, v_vend, v_em, p_evento_id)
  on conflict (singu_empresa_id) do update set
    vendedor_colaborador_id = excluded.vendedor_colaborador_id, transferida_em = excluded.transferida_em,
    origem_evento_id = excluded.origem_evento_id, atualizado_em = now()
  where public.tarefa_carteira.transferida_em <= excluded.transferida_em;
  get diagnostics v_n = row_count;
  return jsonb_build_object('singu_empresa_id', v_empresa, 'aplicado', v_n > 0);
end;
$function$
;

-- tarefas_aplicar_colaborador(p_tipo text, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_aplicar_colaborador(p_tipo text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  u        public.acesso_usuario%rowtype;
  v_achou  boolean;
  v_id     uuid := coalesce(nullif(p_dados->>'colaborador_id', ''), nullif(p_dados->>'dp_colaborador_id', ''))::uuid;
  v_em     timestamptz := nullif(p_dados->>'atualizado_em', '')::timestamptz;
  v_time   text;
  v_dep    text;
  v_cargo  text;
  v_chefe  uuid;
  -- 0.23.3: ficha de desligado editada depois continua desligada. Só volta com a situação nova dita.
  v_desligado boolean := p_tipo = 'colaborador.desligado' or lower(btrim(coalesce(p_dados->>'status', ''))) = 'desligado';
  -- Só o cargo.alterado traz o anterior; nos outros não há como saber se mudou.
  v_mudou_dep boolean := p_tipo = 'colaborador.cargo.alterado'
    and (nullif(p_dados->>'departamento_id', '') is distinct from nullif(p_dados->>'departamento_id_anterior', '')
         or lower(btrim(coalesce(p_dados->>'departamento', ''))) <> lower(btrim(coalesce(p_dados->>'departamento_anterior', ''))));
begin
  if v_id is null then
    raise exception 'colaborador_sem_id' using errcode = '22023';
  end if;
  select * into u from public.acesso_usuario where dp_colaborador_id = v_id for update;
  v_achou := found;
  if v_achou and u.dp_atualizado_em is not null and v_em is not null and v_em < u.dp_atualizado_em then
    return jsonb_build_object('colaborador_id', v_id, 'aplicado', false, 'motivo', 'evento_mais_velho');
  end if;

  select d.time_id into v_time from public.tarefa_times_dp d
   where d.dp_departamento in (nullif(p_dados->>'departamento_id', ''), nullif(p_dados->>'dp_departamento_id', ''),
                               lower(btrim(nullif(p_dados->>'departamento', ''))))
   order by (d.dp_departamento = lower(btrim(coalesce(p_dados->>'departamento', '')))), d.dp_departamento
   limit 1;
  v_dep := coalesce(v_time,
                    case when v_achou and not v_mudou_dep then u.departamento_id end,
                    nullif(p_dados->>'departamento_id', ''), nullif(p_dados->>'dp_departamento_id', ''));
  v_cargo := case when p_dados ? 'cargo_id' or p_dados ? 'dp_cargo_id'
                  then coalesce(nullif(p_dados->>'cargo_id', ''), nullif(p_dados->>'dp_cargo_id', ''))
                  else u.cargo_id end;
  if p_dados ? 'chefe_id' then
    v_chefe := nullif(p_dados->>'chefe_id', '')::uuid;   -- chefe_id e pessoa, como no DP
  else
    v_chefe := u.chefe_id;
  end if;

  insert into public.acesso_usuario (colaborador_id, dp_colaborador_id, nome, email, ativo, departamento_id, time_id, chefe_id,
                                     cargo_id, situacao, dp_atualizado_em, atualizado_em)
  values (v_id, v_id,
          case when p_dados ? 'nome_social'
               then coalesce(nullif(btrim(p_dados->>'nome_social'), ''), nullif(btrim(p_dados->>'nome'), ''), u.nome)
               else coalesce(u.nome, nullif(btrim(p_dados->>'nome'), '')) end,
          coalesce(nullif(p_dados->>'email_corporativo', ''), u.email, ''),
          case when v_desligado or (u.situacao = 'desligado' and nullif(btrim(p_dados->>'status'), '') is null) then false
               else coalesce((p_dados->>'ativo')::boolean, u.ativo, true) end,
          v_dep, coalesce(v_time, case when not v_mudou_dep then u.time_id end), v_chefe, v_cargo,
          case when v_desligado then 'desligado'
               else coalesce(nullif(p_dados->>'status', ''), u.situacao) end,
          coalesce(v_em, u.dp_atualizado_em), now())
  on conflict (colaborador_id) do update set
    -- Espelho, nao sobrescrita: linha da TI pode ter so `auth_user_id` (login) ou so
    -- `colaborador_id`; o evento do DP nao pode apagar o que o outro lado gravou.
    dp_colaborador_id = coalesce(excluded.dp_colaborador_id, acesso_usuario.dp_colaborador_id),
    nome = excluded.nome,
    email = excluded.email, ativo = excluded.ativo, departamento_id = excluded.departamento_id,
    time_id = excluded.time_id,
    chefe_id = excluded.chefe_id, cargo_id = excluded.cargo_id, situacao = excluded.situacao,
    dp_atualizado_em = excluded.dp_atualizado_em, atualizado_em = now();
  return jsonb_strip_nulls(jsonb_build_object('colaborador_id', v_id, 'aplicado', true,
    'login', (select l from public.acesso_ligar_login(v_id) l where l = 'ligado'),   -- o que falta não vai a quem mandou
    'aviso', case when v_time is null and coalesce(p_dados->>'departamento_id', p_dados->>'departamento') is not null
                  then 'departamento_sem_de_para' end));
end;
$function$
;

-- tarefas_aplicar_ferias(p_tipo text, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_aplicar_ferias(p_tipo text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id     text := coalesce(nullif(p_dados->>'dp_ferias_id', ''), nullif(p_dados->>'ferias_id', ''));
  v_col    uuid := coalesce(nullif(p_dados->>'dp_colaborador_id', ''), nullif(p_dados->>'colaborador_id', ''))::uuid;
  v_inicio date := nullif(p_dados->>'data_inicio', '')::date;
  v_fim    date := nullif(p_dados->>'data_fim', '')::date;
  v_em     timestamptz := coalesce(nullif(p_dados->>'ocorrido_em', '')::timestamptz, public.tarefas_hora_do_fato(p_dados), now());
  v_status text := coalesce(p_dados->>'status', '');
  v_sit    text;
  v_n      int;
begin
  if v_id is null or v_col is null then
    raise exception 'ferias_sem_id_ou_colaborador' using errcode = '22023';
  end if;
  v_sit := case
    when p_tipo = 'ferias.cancelada' or p_dados->>'cancelado' = 'true' then 'cancelada'
    when p_tipo = 'ferias.concluida' then 'encerrada'
    when p_tipo in ('ferias.aprovada', 'ferias.iniciada') then 'marcada'
    when p_tipo = 'ferias.alterada' and v_status in ('aprovada', 'agendada', 'em_gozo', 'em_andamento') then 'marcada'
    when p_tipo = 'ferias.alterada' and v_status in ('concluida', 'vencida') then 'encerrada'
    when p_tipo = 'ferias.alterada' and v_status in ('cancelada', 'rejeitada') then 'cancelada'
  end;
  if v_sit is null then
    -- Pedido ainda em análise. Se já valia e voltou para análise, deixa de valer.
    update public.tarefa_ferias set situacao = 'cancelada', ocorrido_em = v_em, atualizado_em = now()
     where dp_ferias_id = v_id and situacao = 'marcada' and ocorrido_em <= v_em and p_tipo = 'ferias.alterada';
    get diagnostics v_n = row_count;
    return jsonb_strip_nulls(jsonb_build_object('colaborador_id', v_col, 'aplicado', v_n > 0,
      'motivo', case when v_n = 0 then 'ferias_nao_aprovadas' end));
  end if;
  if v_inicio is null or v_fim is null then
    if v_sit = 'marcada' then
      raise exception 'ferias_sem_periodo' using errcode = '22023';
    end if;
    update public.tarefa_ferias set situacao = v_sit, ocorrido_em = v_em, atualizado_em = now()
     where dp_ferias_id = v_id and ocorrido_em <= v_em;
  else
    -- Cancelada que chega antes da aprovada também grava: senão a aprovada atrasada valeria.
    insert into public.tarefa_ferias (dp_ferias_id, colaborador_id, inicio, fim, situacao, ocorrido_em)
    values (v_id, v_col, v_inicio, v_fim, v_sit, v_em)
    on conflict (dp_ferias_id) do update set
      colaborador_id = excluded.colaborador_id, inicio = excluded.inicio, fim = excluded.fim,
      situacao = excluded.situacao, ocorrido_em = excluded.ocorrido_em, atualizado_em = now()
    where public.tarefa_ferias.ocorrido_em <= excluded.ocorrido_em;
  end if;
  get diagnostics v_n = row_count;
  return jsonb_strip_nulls(jsonb_build_object('colaborador_id', v_col, 'aplicado', v_n > 0, 'situacao', v_sit,
    'motivo', case when v_n = 0 then 'evento_mais_velho' end));
end;
$function$
;

-- tarefas_avaliar_condicao(p_condicao jsonb, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_avaliar_condicao(p_condicao jsonb, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_todos boolean := true;
  v_itens jsonb := coalesce(p_condicao, '[]'::jsonb);
  i jsonb;
  v_ok boolean;
begin
  if jsonb_typeof(v_itens) = 'object' then
    if v_itens ? 'algum' then
      v_todos := false;
      v_itens := v_itens->'algum';
    elsif v_itens ? 'todos' then
      v_itens := v_itens->'todos';
    else
      v_itens := jsonb_build_array(v_itens);          -- folha sozinha
    end if;
  end if;
  for i in select * from jsonb_array_elements(v_itens) loop
    v_ok := case when jsonb_typeof(i) = 'array' or i ? 'todos' or i ? 'algum'
                 then public.tarefas_avaliar_condicao(i, p_dados)
                 else public.tarefas_avaliar_folha(i, p_dados) end;
    if v_todos and not v_ok then
      return false;
    elsif not v_todos and v_ok then
      return true;
    end if;
  end loop;
  return v_todos;
end;
$function$
;

-- tarefas_avaliar_folha(c jsonb, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_avaliar_folha(c jsonb, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  op text := c->>'op';
  v jsonb := public.tarefas_valor(p_dados, c->>'campo');
  esperado jsonb := c->'valor';
  v_texto text;
  v_data timestamptz;
begin
  if op = 'existe' then
    return v is not null and v <> 'null'::jsonb;
  end if;
  if op = 'vazio' then
    return v is null or v = 'null'::jsonb
        or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '')
        or (jsonb_typeof(v) = 'array' and jsonb_array_length(v) = 0);
  end if;
  if v is null or v = 'null'::jsonb then
    return false;
  end if;
  v_texto := case jsonb_typeof(v) when 'string' then v #>> '{}' else v::text end;
  if op = 'eq' then
    return v = esperado;
  elsif op = 'neq' then
    return v <> esperado;
  elsif op = 'in' then
    return jsonb_typeof(esperado) = 'array' and esperado @> jsonb_build_array(v);
  elsif op in ('gt', 'gte', 'lt', 'lte') then
    if jsonb_typeof(v) <> 'number' or jsonb_typeof(esperado) <> 'number' then
      return false;
    end if;
    return case op when 'gt' then v::numeric > esperado::numeric when 'gte' then v::numeric >= esperado::numeric
                   when 'lt' then v::numeric < esperado::numeric else v::numeric <= esperado::numeric end;
  elsif op = 'contem' then
    if jsonb_typeof(v) = 'array' then
      return v @> jsonb_build_array(esperado);
    end if;
    return jsonb_typeof(esperado) = 'string' and position(lower(esperado #>> '{}') in lower(v_texto)) > 0;
  elsif op = 'comeca_com' then
    return jsonb_typeof(esperado) = 'string' and starts_with(lower(v_texto), lower(esperado #>> '{}'));
  elsif op in ('antes_de', 'depois_de') then
    v_data := public.tarefas_condicao_data(v);
    if v_data is null or public.tarefas_condicao_data(esperado) is null then
      return false;
    end if;
    return case op when 'antes_de' then v_data < public.tarefas_condicao_data(esperado)
                   else v_data > public.tarefas_condicao_data(esperado) end;
  elsif op = 'entre' then
    if jsonb_typeof(esperado) <> 'array' or jsonb_array_length(esperado) <> 2 then
      return false;
    end if;
    if jsonb_typeof(v) = 'number' and jsonb_typeof(esperado->0) = 'number' and jsonb_typeof(esperado->1) = 'number' then
      return v::numeric between (esperado->0)::numeric and (esperado->1)::numeric;
    end if;
    v_data := public.tarefas_condicao_data(v);
    return v_data is not null
       and v_data between public.tarefas_condicao_data(esperado->0) and public.tarefas_condicao_data(esperado->1);
  end if;
  raise exception 'operador de condição desconhecido: %', op using errcode = '22023';
end;
$function$
;

-- tarefas_avisar_acesso(p_evento_id uuid, p_colaborador uuid, p_sistema text, p_papel text)

CREATE OR REPLACE FUNCTION public.tarefas_avisar_acesso(p_evento_id uuid, p_colaborador uuid, p_sistema text, p_papel text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_sla  numeric;
  v_quem uuid;
begin
  v_sla := (public.tarefas_config('robo_parado_sla_horas_uteis', '4'::jsonb) #>> '{}')::numeric;
  v_quem := (public.tarefas_ocupantes('admin', null, 'tarefa') || public.tarefas_ocupantes('*', null, 'tarefa'))[1];
  insert into public.tarefas (sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, status, prioridade,
                              prazo, sla_horas_uteis, ref_tipo, ref_id, chave_idempotencia)
  values (coalesce(public.tarefas_sistema_da_casa(), p_sistema), 'acesso_em_duvida',
    left('Conferir acesso: ' || coalesce(p_papel, 'todos os papéis') || ' em ' || p_sistema, 200),
    'O Departamento Pessoal mandou tirar e dar este acesso, e não dá para saber qual foi o último. A pessoa ficou SEM o acesso. '
      || 'Se ela deve ter, conceda de novo no Departamento Pessoal. Aviso ' || p_evento_id || '.',
    v_quem, case when v_quem is not null then 'papel' else 'fila' end,
    nullif(public.tarefas_config('aviso_parado', '{}'::jsonb)->>'time_id', ''), 'todo', 'high',
    public.tarefas_prazo_horas_uteis(now(), v_sla), v_sla, 'colaborador', p_colaborador, 'acesso_em_duvida:' || p_evento_id)
  on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing;
exception when others then
  raise warning 'tarefas_avisar_acesso: % (evento %)', sqlerrm, p_evento_id;
end;
$function$
;

-- tarefas_avisar_parados(p_limite integer)

CREATE OR REPLACE FUNCTION public.tarefas_avisar_parados(p_limite integer DEFAULT 50)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_sla  numeric := (public.tarefas_config('robo_parado_sla_horas_uteis', '4'::jsonb) #>> '{}')::numeric;
  -- As telas filtram pelo sistema da casa, e tarefa sem dono só aparece para o time dela. Vale o da
  -- regra ou do quadro que falhou; o que não é de regra vai para o padrão abaixo.
  v_padrao jsonb := public.tarefas_config('aviso_parado', '{}'::jsonb);
  v_casa text := public.tarefas_sistema_da_casa();
  v_quem jsonb;
  i record;
  v_n int := 0;
begin
  update public.tarefas t set status = 'done',
         resultado = coalesce(nullif(btrim(t.resultado), ''), 'O aviso foi refeito e terminou bem.')
   where t.tipo = 'aviso_parado' and t.status not in ('done', 'cancelled')
     and not exists (select 1 from public.tarefa_inbox_erros e
                      where 'aviso_parado:' || e.evento_id = t.chave_idempotencia and e.resolvido_em is null);
  for i in select e.evento_id, x.tipo, x.origem, string_agg(e.efeito, ', ' order by e.efeito) as efeitos,
                  (array_agg(d.sistema order by e.efeito) filter (where d.sistema is not null))[1] as sistema,
                  (array_agg(d.time_id order by e.efeito) filter (where d.sistema is not null))[1] as time_id
             from public.tarefa_inbox_erros e join public.tarefa_inbox x on x.evento_id = e.evento_id
             left join lateral (
               select r.sistema, r.time_id from public.regras_tarefa r where e.efeito in ('criar:' || r.id, 'concluir:' || r.id)
               union all
               select b.sistema, q.time_id from public.tarefa_robos b left join public.tarefa_quadros q on q.id = b.quadro_id
                where e.efeito = 'robo:' || b.id) d on true
            where e.resolvido_em is null and e.tentativas >= 5
              and not exists (select 1 from public.tarefas t where t.chave_idempotencia = 'aviso_parado:' || e.evento_id)
            group by e.evento_id, x.tipo, x.origem order by min(e.primeiro_em) limit p_limite loop
    i.sistema := coalesce(i.sistema, v_casa);
    i.time_id := coalesce(i.time_id, nullif(v_padrao->>'time_id', ''));
    if i.sistema is null then
      raise warning 'aviso parado sem sistema da casa (tarefa_config.aviso_parado): evento %', i.evento_id;
      continue;                                       -- ninguém veria; a linha segue em tarefa_inbox_erros
    end if;
    v_quem := public.tarefas_resolver_responsavel(jsonb_strip_nulls(jsonb_build_object('tipo', 'papel',
      'papel', public.tarefas_config('papel_coordenador', '"coordenador"'::jsonb) #>> '{}', 'departamento_id', i.time_id)),
      '{}'::jsonb, i.time_id);
    -- 0.23.4: time sem ninguém (ou nenhum time) deixaria a tarefa sem quem a visse: vai para quem administra.
    if v_quem->>'colaborador_id' is null and not exists (
         select 1 from public.acesso_usuario u
          where u.time_id = i.time_id and public.tarefas_disponivel(coalesce(u.dp_colaborador_id, u.colaborador_id))) then
      v_quem := jsonb_build_object('colaborador_id',
        (public.tarefas_ocupantes('admin', null, 'tarefa') || public.tarefas_ocupantes('*', null, 'tarefa'))[1]);
    end if;
    -- O texto do erro pode citar dado de pessoa: fica só na tabela.
    insert into public.tarefas (sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, status, prioridade,
                                prazo, sla_horas_uteis, chave_idempotencia)
    values (i.sistema, 'aviso_parado', left('Tratar aviso parado: ' || i.tipo, 200),
      'O aviso "' || i.tipo || '", de ' || coalesce(nullif(i.origem, ''), 'origem não informada') || ', chegou e uma parte dele falha há 5 tentativas: '
        || i.efeitos || '. O resto foi feito. O motivo está em tarefa_inbox_erros, evento ' || i.evento_id
        || '. Corrigida a causa, ele é refeito sozinho por dois dias; depois disso, refaça com tarefas_processar_evento. Esta tarefa fecha quando der certo.',
      nullif(v_quem->>'colaborador_id', '')::uuid,
      case when v_quem->>'colaborador_id' is not null then 'papel' else 'fila' end, i.time_id,
      'todo', 'high', public.tarefas_prazo_horas_uteis(now(), v_sla), v_sla, 'aviso_parado:' || i.evento_id)
    on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$function$
;

-- tarefas_condicao_data(p_valor jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_condicao_data(p_valor jsonb)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if jsonb_typeof(p_valor) = 'object' and p_valor ? 'hoje_mais_horas_uteis' then
    return public.tarefas_prazo_horas_uteis(now(), (p_valor->>'hoje_mais_horas_uteis')::numeric);
  elsif jsonb_typeof(p_valor) = 'string' then
    return (p_valor #>> '{}')::timestamptz;
  end if;
  return null;
exception when others then
  return null;                                         -- texto que não é data: a folha não vale
end;
$function$
;

-- tarefas_condicao_valida(p_cond jsonb, p_nivel integer)

CREATE OR REPLACE FUNCTION public.tarefas_condicao_valida(p_cond jsonb, p_nivel integer DEFAULT 1)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_itens jsonb;
  i jsonb;
begin
  if p_cond is null or p_nivel > 3 then
    return false;
  end if;
  if jsonb_typeof(p_cond) = 'array' then
    v_itens := p_cond;
  elsif jsonb_typeof(p_cond) = 'object' and (p_cond ? 'todos') <> (p_cond ? 'algum')
        and (select count(*) from jsonb_object_keys(p_cond)) = 1 then
    v_itens := coalesce(p_cond->'todos', p_cond->'algum');
    if jsonb_typeof(v_itens) <> 'array' then
      return false;
    end if;
  else
    return false;
  end if;
  for i in select * from jsonb_array_elements(v_itens) loop
    if jsonb_typeof(i) = 'array' or (jsonb_typeof(i) = 'object' and (i ? 'todos' or i ? 'algum')) then
      if not public.tarefas_condicao_valida(i, p_nivel + 1) then
        return false;
      end if;
    elsif jsonb_typeof(i) <> 'object'
          or length(btrim(coalesce(i->>'campo', ''))) = 0
          or coalesce(i->>'op', '') not in ('eq', 'neq', 'in', 'existe', 'gt', 'gte', 'lt', 'lte', 'contem',
                                            'comeca_com', 'vazio', 'antes_de', 'depois_de', 'entre')
          or (i->>'op' = 'entre' and not (jsonb_typeof(i->'valor') = 'array' and jsonb_array_length(i->'valor') = 2)) then
      return false;
    end if;
  end loop;
  return true;
end;
$function$
;

-- tarefas_conferir_checklist()

CREATE OR REPLACE FUNCTION public.tarefas_conferir_checklist()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Conclusão por evento (o fato já aconteceu lá fora) não é barrada: travar aqui
  -- faria o remetente reenviar para sempre. O checklist vale para quem fecha à mão.
  if coalesce(current_setting('promo_tarefas.via_evento', true), '') = 'sim' then
    return new;
  end if;
  if new.status = 'done' and old.status <> 'done' and exists (
       select 1 from public.tarefa_checklist c
        where c.tarefa_id = new.id and c.obrigatorio and not c.feito) then
    raise exception 'tarefa % tem item obrigatório pendente no checklist', new.id
      using errcode = 'P0001', hint = 'checklist_obrigatorio';
  end if;
  return new;
end;
$function$
;

-- tarefas_conferir_coluna()

CREATE OR REPLACE FUNCTION public.tarefas_conferir_coluna()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c public.tarefa_colunas%rowtype;
  v_quadro uuid;
  v_limite int;
  v_n int;
begin
  if tg_op = 'UPDATE' and new.coluna_id is not null and new.coluna_id is not distinct from old.coluna_id
     and new.status is distinct from old.status then
    select * into c from public.tarefa_colunas where id = new.coluna_id;
    if found and c.status <> new.status then
      new.coluna_id := (select c2.id from public.tarefa_colunas c2
                         where c2.quadro_id = c.quadro_id and c2.ativo and c2.status = new.status
                         order by c2.posicao, c2.nome, c2.id limit 1);
    end if;
  end if;

  if new.coluna_id is not null then
    select * into c from public.tarefa_colunas where id = new.coluna_id;
    if not found or c.status <> new.status or (new.quadro_id is not null and c.quadro_id <> new.quadro_id) then
      raise exception 'coluna % nao pertence ao quadro % ou tem status diferente de %',
        new.coluna_id, new.quadro_id, new.status
        using errcode = 'P0001', hint = 'coluna_incoerente';
    end if;
    if (tg_op = 'INSERT' or new.coluna_id is distinct from old.coluna_id)
       and c.limite_cartoes is not null and c.status not in ('done', 'cancelled') then
      perform pg_advisory_xact_lock(hashtextextended('promo_tarefas:coluna:' || new.coluna_id::text, 0));
      select count(*) into v_n from public.tarefas t where t.coluna_id = new.coluna_id and t.id <> new.id;
      if v_n >= c.limite_cartoes then
        raise exception 'coluna % (%) cheia: % de % cartoes', c.nome, new.coluna_id, v_n, c.limite_cartoes
          using errcode = 'P0001', hint = 'coluna_cheia';
      end if;
    end if;
    new.coluna_retida_id := null;                  -- o cartão retido entrou numa coluna
  end if;

  v_quadro := coalesce(new.quadro_id, c.quadro_id);
  if tg_op = 'UPDATE' and new.status = 'doing' and new.responsavel_id is not null and v_quadro is not null
     and (old.status <> 'doing' or new.responsavel_id is distinct from old.responsavel_id
          or new.quadro_id is distinct from old.quadro_id) then
    select q.limite_por_pessoa into v_limite from public.tarefa_quadros q where q.id = v_quadro;
    if v_limite is not null then
      perform pg_advisory_xact_lock(
        hashtextextended('promo_tarefas:pessoa:' || v_quadro::text || ':' || new.responsavel_id::text, 0));
      select count(*) into v_n
        from public.tarefas t
       where t.id <> new.id and t.status = 'doing' and t.responsavel_id = new.responsavel_id
         and (t.quadro_id = v_quadro
              or t.coluna_id in (select c3.id from public.tarefa_colunas c3 where c3.quadro_id = v_quadro));
      if v_n >= v_limite then
        raise exception 'responsavel % ja tem % de % cartoes em andamento no quadro %',
          new.responsavel_id, v_n, v_limite, v_quadro
          using errcode = 'P0001', hint = 'limite_por_pessoa';
      end if;
    end if;
  end if;
  return new;
end;
$function$
;

-- tarefas_conferir_fechamento()

CREATE OR REPLACE FUNCTION public.tarefas_conferir_fechamento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_motivo text;
  v_exigir text;
begin
  if new.status = 'cancelled' and (tg_op = 'INSERT' or old.status is distinct from 'cancelled') then
    if length(btrim(coalesce(new.motivo_cancelamento, ''))) = 0 then
      raise exception 'tarefa % só cancela com motivo', new.id
        using errcode = 'P0001', hint = 'motivo_cancelamento_obrigatorio';
    end if;
    select m.motivo into v_motivo
      from public.tarefa_motivos_cancelamento m
     where m.ativo
       and lower(btrim(m.motivo)) = lower(btrim(new.motivo_cancelamento))
       and m.quadro_id is not distinct from (
             case when new.quadro_id is not null and exists (
                    select 1 from public.tarefa_motivos_cancelamento p
                     where p.quadro_id = new.quadro_id and p.ativo)
                  then new.quadro_id end);
    if v_motivo is null then
      raise exception 'motivo "%" não está na lista do quadro', new.motivo_cancelamento
        using errcode = 'P0001', hint = 'motivo_cancelamento_invalido';
    end if;
    new.motivo_cancelamento := v_motivo;
  elsif new.status <> 'cancelled' and tg_op = 'UPDATE' and old.status = 'cancelled' then
    new.motivo_cancelamento := null;
  end if;

  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done')
     and length(btrim(coalesce(new.resultado, ''))) = 0 then
    select q.exigir_resultado into v_exigir from public.tarefa_quadros q where q.id = new.quadro_id;
    v_exigir := coalesce(v_exigir, 'regra');
    if v_exigir = 'sempre' or (v_exigir = 'regra' and new.regra_id is not null) then
      raise exception 'tarefa % só conclui com o resultado escrito', new.id
        using errcode = 'P0001', hint = 'resultado_obrigatorio';
    end if;
  end if;

  if new.status in ('done', 'cancelled') and new.cronometro_iniciado_em is not null then
    new.tempo_gasto_minutos := new.tempo_gasto_minutos
      + greatest(0, round(extract(epoch from (now() - new.cronometro_iniciado_em)) / 60))::int;
    new.cronometro_iniciado_em := null;
  end if;
  return new;
end;
$function$
;

-- tarefas_config(p_chave text, p_padrao jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_config(p_chave text, p_padrao jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((select c.valor from public.tarefa_config c where c.chave = p_chave), p_padrao)
$function$
;

-- tarefas_cronometro(p_tarefa_id uuid, p_acao text, p_minutos integer)

CREATE OR REPLACE FUNCTION public.tarefas_cronometro(p_tarefa_id uuid, p_acao text, p_minutos integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  t public.tarefas%rowtype;
begin
  if public.tarefas_meu_colaborador_id() is null or not public.tarefas_pode_na_tarefa('editar', p_tarefa_id) then
    raise exception 'sem permissão na tarefa %', p_tarefa_id using errcode = '42501', hint = 'sem_permissao';
  end if;
  select * into t from public.tarefas where id = p_tarefa_id for update;
  if p_acao = 'iniciar' then
    if t.status in ('done', 'cancelled') then
      raise exception 'tarefa % está fechada', p_tarefa_id using errcode = 'P0001', hint = 'tarefa_fechada';
    end if;
    update public.tarefas set cronometro_iniciado_em = coalesce(cronometro_iniciado_em, now())
     where id = p_tarefa_id and cronometro_iniciado_em is null;
  elsif p_acao = 'pausar' then
    update public.tarefas
       set tempo_gasto_minutos = tempo_gasto_minutos
             + greatest(0, round(extract(epoch from (now() - cronometro_iniciado_em)) / 60))::int,
           cronometro_iniciado_em = null
     where id = p_tarefa_id and cronometro_iniciado_em is not null;
  elsif p_acao = 'lancar' then
    if p_minutos is null or p_minutos not between 1 and 1440 then
      raise exception 'minutos fora de 1..1440' using errcode = 'P0001', hint = 'minutos_invalidos';
    end if;
    update public.tarefas set tempo_gasto_minutos = tempo_gasto_minutos + p_minutos where id = p_tarefa_id;
  else
    raise exception 'ação % desconhecida', p_acao using errcode = 'P0001', hint = 'acao_invalida';
  end if;
  select * into t from public.tarefas where id = p_tarefa_id;
  return jsonb_build_object('tempo_gasto_minutos', t.tempo_gasto_minutos,
                            'cronometro_iniciado_em', t.cronometro_iniciado_em, 'versao', t.versao);
end;
$function$
;

-- tarefas_dados_por_item(p_para_cada text, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_dados_por_item(p_para_cada text, p_dados jsonb)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_lista jsonb;
begin
  if p_para_cada is null then
    return next p_dados;
    return;
  end if;
  v_lista := public.tarefas_valor(p_dados, p_para_cada);
  if jsonb_typeof(v_lista) = 'array' then
    return query select p_dados || jsonb_build_object('item', t.valor, 'item_posicao', t.ord)
                   from jsonb_array_elements(v_lista) with ordinality as t(valor, ord) order by t.ord;
  end if;
end;
$function$
;

-- tarefas_dia_sem_hora(p_em timestamp with time zone)

CREATE OR REPLACE FUNCTION public.tarefas_dia_sem_hora(p_em timestamp with time zone)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case when (p_em at time zone 'UTC')::time = time '00:00' then (p_em at time zone 'UTC')::date
              when (p_em at time zone 'America/Sao_Paulo')::time = time '00:00' then (p_em at time zone 'America/Sao_Paulo')::date end
$function$
;

-- tarefas_dia_util(p_data date, p_feriados date[])

CREATE OR REPLACE FUNCTION public.tarefas_dia_util(p_data date, p_feriados date[])
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select extract(isodow from p_data) between 1 and 5
     and not (p_data = any (coalesce(p_feriados, '{}'::date[])));
$function$
;

-- tarefas_dias_uteis_entre(p_a date, p_b date, p_feriados date[])

CREATE OR REPLACE FUNCTION public.tarefas_dias_uteis_entre(p_a date, p_b date, p_feriados date[])
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
begin
  if p_a is null or p_b is null then
    return null;
  end if;
  if p_b < p_a then
    return -public.tarefas_dias_uteis_entre(p_b, p_a, p_feriados);
  end if;
  if p_b - p_a > 3700 then
    raise exception 'dias_uteis_entre_longe_demais: % a %', p_a, p_b using errcode = '22023';
  end if;
  return (select count(*)::integer
            from generate_series(1, p_b - p_a) as i
           where public.tarefas_dia_util(p_a + i, p_feriados));
end;
$function$
;

-- tarefas_disponivel(p_colaborador_id uuid)

CREATE OR REPLACE FUNCTION public.tarefas_disponivel(p_colaborador_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((
    select u.ativo and (u.valido_ate is null or u.valido_ate > now())
           and coalesce(u.situacao, 'ativo') not in ('ferias', 'afastado', 'desligado')
           and not exists (select 1 from public.tarefa_ferias f
                            where f.colaborador_id = p_colaborador_id and f.situacao = 'marcada'
                              and (now() at time zone 'America/Sao_Paulo')::date between f.inicio and f.fim)
      from public.acesso_usuario u
       where coalesce(u.dp_colaborador_id, u.colaborador_id) = p_colaborador_id), false)
$function$
;

-- tarefas_efeito_falhou(p_evento_id uuid, p_efeito text, p_erro text)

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
;

-- tarefas_eh_dia_util(p_data date)

CREATE OR REPLACE FUNCTION public.tarefas_eh_dia_util(p_data date)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  return public.tarefas_dia_util(p_data, public.tarefas_feriados_do_espelho());
end;
$function$
;

-- tarefas_fechar_papeis_preenchidos(p_tipo text)

CREATE OR REPLACE FUNCTION public.tarefas_fechar_papeis_preenchidos(p_tipo text)
 RETURNS uuid[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v record;
  v_fechadas uuid[] := '{}';
begin
  for v in select pv.* from public.tarefa_papeis_vagos pv where pv.fechada_em is null order by pv.aberta_em loop
    continue when cardinality(public.tarefas_ocupantes(v.papel, nullif(v.escopo, '*'), v.sistema)) = 0;
    perform set_config('promo_tarefas.via_evento', 'sim', true);
    update public.tarefas t
       set status = 'done',
           resultado = coalesce(nullif(btrim(t.resultado), ''), 'Papel ' || v.papel || ' ganhou ocupante (evento ' || p_tipo || ')')
     where t.id = v.tarefa_id and t.status not in ('done', 'cancelled');
    perform set_config('promo_tarefas.via_evento', '', true);
    update public.tarefa_papeis_vagos set fechada_em = now() where tarefa_id = v.tarefa_id;
    v_fechadas := v_fechadas || v.tarefa_id;
  end loop;
  return v_fechadas;
end;
$function$
;

-- tarefas_feriados_do_espelho(p_uf text, p_cidade text)

CREATE OR REPLACE FUNCTION public.tarefas_feriados_do_espelho(p_uf text DEFAULT NULL::text, p_cidade text DEFAULT NULL::text)
 RETURNS date[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with local as (
    select nullif(btrim(p_uf), '') as uf, p_cidade as cidade where nullif(btrim(p_uf), '') is not null
    union all
    select nullif(btrim(c.valor->>'uf'), ''), c.valor->>'cidade'
      from public.tarefa_config c where c.chave = 'calendario_local' and nullif(btrim(p_uf), '') is null
  )
  select coalesce(array_agg(f.data order by f.data), '{}'::date[])
    from (select distinct a.data
            from public.tarefa_feriados a
            left join local l on true
           where a.removido_em is null
             and (l.uf is null
               or a.origem = 'nacional'
               or (nullif(btrim(a.uf), '') is null and nullif(btrim(a.cidade), '') is null)
               or ((nullif(btrim(a.uf), '') is null or lower(btrim(a.uf)) = lower(l.uf))
                   and (nullif(btrim(a.cidade), '') is null
                        or lower(btrim(a.cidade)) = lower(btrim(coalesce(l.cidade, ''))))))) f;
$function$
;

-- tarefas_ficha_sem_hora(p_tipo text, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_ficha_sem_hora(p_tipo text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_em  timestamptz;
  v_dia date;
begin
  -- Aqui dentro, e não no declare: erro no declare não passa pelo exception abaixo.
  v_em := nullif(p_dados->>'atualizado_em', '')::timestamptz;
  v_dia := public.tarefas_dia_sem_hora(v_em);
  if v_dia is null or not (p_tipo = 'colaborador.desligado' or lower(btrim(coalesce(p_dados->>'status', ''))) = 'desligado'
                           or lower(btrim(coalesce(p_dados->>'ativo', ''))) = 'false') then
    return p_dados;
  end if;
  return p_dados || jsonb_build_object('atualizado_em', greatest(public.tarefas_hora_da_retirada(v_em),
    (select max(u.dp_atualizado_em) from public.acesso_usuario u
      where u.dp_colaborador_id = coalesce(nullif(p_dados->>'colaborador_id', ''), nullif(p_dados->>'dp_colaborador_id', ''))::uuid
        and (u.dp_atualizado_em at time zone 'America/Sao_Paulo')::date = v_dia)));
exception when others then
  return p_dados;                                     -- data ruim não segura a retirada
end;
$function$
;

-- tarefas_hora_da_retirada(p_em timestamp with time zone)

CREATE OR REPLACE FUNCTION public.tarefas_hora_da_retirada(p_em timestamp with time zone)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case when d.dia is null then p_em
              else greatest(d.dia::timestamp at time zone 'America/Sao_Paulo',
                            least(now(), ((d.dia + 1)::timestamp at time zone 'America/Sao_Paulo') - interval '1 microsecond')) end
    from (select public.tarefas_dia_sem_hora(p_em) as dia) d
$function$
;

-- tarefas_hora_do_fato(p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_hora_do_fato(p_dados jsonb)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
  return nullif(p_dados->>'_ocorrido_em', '')::timestamptz;
exception when others then
  return null;
end;
$function$
;

-- tarefas_horas_uteis_entre(p_inicio timestamp with time zone, p_fim timestamp with time zone)

CREATE OR REPLACE FUNCTION public.tarefas_horas_uteis_entre(p_inicio timestamp with time zone, p_fim timestamp with time zone)
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c_fuso  constant text := 'America/Sao_Paulo';
  c_abre  constant interval := interval '8 hours';   -- 08:00
  c_fecha constant interval := interval '18 hours';  -- 18:00
  v_ini   timestamp;
  v_fim   timestamp;
begin
  if p_inicio is null or p_fim is null or not isfinite(p_inicio) or not isfinite(p_fim) then
    return null;
  end if;
  if p_fim <= p_inicio then
    return 0;
  end if;
  v_ini := p_inicio at time zone c_fuso;
  v_fim := p_fim at time zone c_fuso;
  if v_fim::date - v_ini::date > 4000 then
    raise exception 'horas_uteis_entre_longe_demais: % a %', p_inicio, p_fim using errcode = '22023';
  end if;
  return coalesce((
    select sum(greatest(0, extract(epoch from (least(v_fim, g.dia + c_fecha) - greatest(v_ini, g.dia + c_abre))) / 3600))
      from (select d::date as dia from generate_series(v_ini::date, v_fim::date, interval '1 day') as d) g
     where public.tarefas_eh_dia_util(g.dia)
  ), 0);
end;
$function$
;

-- tarefas_marcar_papel_tirado(p_colaborador uuid, p_sistema text, p_papel text, p_evento_id uuid, p_em timestamp with time zone)

CREATE OR REPLACE FUNCTION public.tarefas_marcar_papel_tirado(p_colaborador uuid, p_sistema text, p_papel text, p_evento_id uuid, p_em timestamp with time zone)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  insert into public.acesso_papeis as p (colaborador_id, sistema, papel, ativo, origem_evento_id, fato_em)
  values (p_colaborador, p_sistema, p_papel, false, p_evento_id, p_em)
  on conflict (colaborador_id, sistema, papel) do update
    set fato_em = greatest(p.fato_em, excluded.fato_em), atualizado_em = now()
  where not p.ativo;
$function$
;

-- tarefas_modelo_aviso_aprovar(p_id uuid, p_aprovar boolean)

CREATE OR REPLACE FUNCTION public.tarefas_modelo_aviso_aprovar(p_id uuid, p_aprovar boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();
begin
  if not public.tarefas_pode_aprovar_aviso() then
    return jsonb_build_object('ok', false, 'error', 'sem_permissao_aprovar');
  end if;
  if not exists (select 1 from public.tarefa_modelos_aviso where id = p_id) then
    return jsonb_build_object('ok', false, 'error', 'modelo_nao_encontrado');
  end if;
  update public.tarefa_modelos_aviso
     set aprovado_em     = case when p_aprovar then now() end,
         aprovado_por_id = case when p_aprovar then v_eu end
   where id = p_id;
  return jsonb_build_object('ok', true, 'aprovado', p_aprovar);
end;
$function$
;

-- tarefas_modelo_aviso_ligar(p_id uuid, p_ativo boolean)

CREATE OR REPLACE FUNCTION public.tarefas_modelo_aviso_ligar(p_id uuid, p_ativo boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.tarefas_pode_configurar_algum() then
    return jsonb_build_object('ok', false, 'error', 'sem_permissao');
  end if;
  if not exists (select 1 from public.tarefa_modelos_aviso where id = p_id) then
    return jsonb_build_object('ok', false, 'error', 'modelo_nao_encontrado');
  end if;
  update public.tarefa_modelos_aviso set ativo = p_ativo where id = p_id;
  return jsonb_build_object('ok', true, 'ativo', p_ativo);
end;
$function$
;

-- tarefas_modelo_aviso_salvar(p_modelo jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_modelo_aviso_salvar(p_modelo jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id      uuid := nullif(p_modelo->>'id', '')::uuid;
  v_sistema text := btrim(coalesce(p_modelo->>'sistema', ''));
  v_nome    text := btrim(coalesce(p_modelo->>'nome', ''));
  v_canal   text := coalesce(nullif(btrim(coalesce(p_modelo->>'canal', '')), ''), 'interno');
  v_texto   text := btrim(coalesce(p_modelo->>'texto', ''));
  v_ativo   boolean := coalesce((p_modelo->>'ativo')::boolean, true);
  v_antes   public.tarefa_modelos_aviso%rowtype;
  v_caiu    boolean := false;
begin
  if not public.tarefas_pode_configurar_algum() then
    return jsonb_build_object('ok', false, 'error', 'sem_permissao');
  end if;
  if v_sistema = '' or v_nome = '' or v_texto = '' then
    return jsonb_build_object('ok', false, 'error', 'campo_obrigatorio_vazio');
  end if;
  if v_canal not in ('interno', 'whatsapp', 'email') then
    return jsonb_build_object('ok', false, 'error', 'canal_invalido');
  end if;
  if length(v_texto) > 2000 then
    return jsonb_build_object('ok', false, 'error', 'texto_longo_demais');
  end if;

  if v_id is null then
    insert into public.tarefa_modelos_aviso (sistema, nome, canal, texto, ativo)
    values (v_sistema, v_nome, v_canal, v_texto, v_ativo)
    returning id into v_id;
    -- Nasce sem aprovação: o robô não pode usá-lo ainda, e a tela diz isso.
    return jsonb_build_object('ok', true, 'id', v_id, 'aprovado', false);
  end if;

  select * into v_antes from public.tarefa_modelos_aviso where id = v_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'modelo_nao_encontrado');
  end if;
  v_caiu := v_antes.aprovado_em is not null
            and (v_antes.texto is distinct from v_texto or v_antes.canal is distinct from v_canal);

  update public.tarefa_modelos_aviso
     set sistema = v_sistema,
         nome    = v_nome,
         canal   = v_canal,
         texto   = v_texto,
         ativo   = v_ativo,
         aprovado_em     = case when v_caiu then null else aprovado_em end,
         aprovado_por_id = case when v_caiu then null else aprovado_por_id end
   where id = v_id;

  return jsonb_build_object('ok', true, 'id', v_id, 'aprovacao_caiu', v_caiu,
                            'aprovado', not v_caiu and v_antes.aprovado_em is not null);
end;
$function$
;

-- tarefas_ocupantes(p_papel text, p_departamento text, p_sistema text)

CREATE OR REPLACE FUNCTION public.tarefas_ocupantes(p_papel text, p_departamento text DEFAULT NULL::text, p_sistema text DEFAULT NULL::text)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- `coalesce`: a linha do DP sempre tem os dois; a da TI pode ter so um.
  select coalesce(array_agg(coalesce(u.dp_colaborador_id, u.colaborador_id)
                            order by coalesce(u.dp_colaborador_id, u.colaborador_id)), '{}'::uuid[])
    from public.acesso_usuario u
   where public.tarefas_disponivel(coalesce(u.dp_colaborador_id, u.colaborador_id))
     and (p_departamento is null or u.departamento_id = p_departamento)
     and (p_papel is null
          or u.cargo_id = p_papel
          or exists (select 1 from public.acesso_papeis ap
                      where ap.colaborador_id = coalesce(u.dp_colaborador_id, u.colaborador_id)
                        and ap.papel = p_papel and ap.ativo
                        and (ap.desde is null or ap.desde <= now())
                        and (ap.valido_ate is null or ap.valido_ate > now())
                        and (p_sistema is null or ap.sistema = p_sistema)))
$function$
;

-- tarefas_origem(p_regra_id uuid, p_criado_por_id uuid, p_responsavel_id uuid)

CREATE OR REPLACE FUNCTION public.tarefas_origem(p_regra_id uuid, p_criado_por_id uuid, p_responsavel_id uuid)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when p_regra_id is not null or p_criado_por_id is null then 'regra'
    when p_criado_por_id = p_responsavel_id then 'propria'
    else 'atribuida'
  end
$function$
;

-- tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)

CREATE OR REPLACE FUNCTION public.tarefas_pode(p_acao text, p_responsavel_id uuid, p_criado_por_id uuid, p_time_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();   -- pessoa (dp_colaborador_id)
  v_meu_time text;
begin
  if v_eu is null then
    return false;                                   -- sem login, inativo ou vencido
  end if;
  if p_acao not in ('ler', 'editar', 'comentar') then
    return false;                                   -- outras ações nascem com o promo-acessos
  end if;
  if p_responsavel_id = v_eu or p_criado_por_id = v_eu then
    return true;                                    -- nível P
  end if;
  if p_responsavel_id is not null and exists (
       select 1 from public.acesso_usuario r
        where r.colaborador_id = p_responsavel_id and r.chefe_id = v_eu) then
    return true;                                    -- chefe imediato do responsável
  end if;
  if p_responsavel_id is null and p_time_id is not null then
    select u.time_id into v_meu_time from public.acesso_usuario u where u.colaborador_id = v_eu;
    return v_meu_time is not null and v_meu_time = p_time_id;  -- fila sem dono do meu time
  end if;
  return false;
end;
$function$
;

-- tarefas_pode_aprovar_aviso()

CREATE OR REPLACE FUNCTION public.tarefas_pode_aprovar_aviso()
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();
  v_papeis text[];
begin
  if v_eu is null then
    return false;
  end if;
  select array(select jsonb_array_elements_text(
           public.tarefas_config('papeis_aprovam_aviso', '[]'::jsonb)))
    into v_papeis;
  if array_length(v_papeis, 1) is null then
    return false;                                   -- o dono ainda não ligou ninguém
  end if;
  return exists (
    select 1 from public.acesso_papeis p
     where p.colaborador_id = v_eu
       and p.ativo
       and (p.valido_ate is null or p.valido_ate > now())
       and p.papel = any (v_papeis));
end;
$function$
;

-- tarefas_pode_configurar(p_time_id text)

CREATE OR REPLACE FUNCTION public.tarefas_pode_configurar(p_time_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();
  v_papeis text[];
begin
  if v_eu is null or p_time_id is null then
    return false;                                   -- sem login, inativo, vencido ou sem time
  end if;
  if public.tarefas_sou_admin() then
    return true;
  end if;
  -- Coordenador do time: chefia ao menos uma pessoa lotada nesse departamento.
  if exists (
       select 1
         from public.acesso_usuario u
        where u.chefe_id = v_eu
          and u.departamento_id = p_time_id) then
    return true;
  end if;
  -- Papel administrativo, se o dono tiver ligado algum.
  select array(select jsonb_array_elements_text(
           public.tarefas_config('papeis_configuram_regra', '[]'::jsonb)))
    into v_papeis;
  if array_length(v_papeis, 1) is null then
    return false;
  end if;
  return exists (
    select 1
      from public.acesso_papeis p
     where p.colaborador_id = v_eu
       and p.ativo
       and (p.valido_ate is null or p.valido_ate > now())
       and p.papel = any (v_papeis));
end;
$function$
;

-- tarefas_pode_configurar_algum()

CREATE OR REPLACE FUNCTION public.tarefas_pode_configurar_algum()
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();
  v_papeis text[];
begin
  if v_eu is null then
    return false;
  end if;
  if public.tarefas_sou_admin() then
    return true;
  end if;
  -- Coordenador de qualquer time: chefia ao menos uma pessoa lotada em algum.
  if exists (select 1 from public.acesso_usuario u
              where u.chefe_id = v_eu and u.departamento_id is not null) then
    return true;
  end if;
  select array(select jsonb_array_elements_text(
           public.tarefas_config('papeis_configuram_regra', '[]'::jsonb)))
    into v_papeis;
  if array_length(v_papeis, 1) is null then
    return false;
  end if;
  return exists (
    select 1 from public.acesso_papeis p
     where p.colaborador_id = v_eu
       and p.ativo
       and (p.valido_ate is null or p.valido_ate > now())
       and p.papel = any (v_papeis));
end;
$function$
;

-- tarefas_pode_mudar_prazo(p_responsavel_id uuid, p_criado_por_id uuid)

CREATE OR REPLACE FUNCTION public.tarefas_pode_mudar_prazo(p_responsavel_id uuid, p_criado_por_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();   -- pessoa: e o que chefe_id guarda
begin
  if v_eu is null then
    return false;
  end if;
  if p_criado_por_id = v_eu then
    return true;                                    -- quem criou
  end if;
  return p_responsavel_id is not null and exists (
    select 1 from public.acesso_usuario r
     where r.colaborador_id = p_responsavel_id and r.chefe_id = v_eu);  -- chefe do responsavel
end;
$function$
;

-- tarefas_pode_na_tarefa(p_acao text, p_tarefa_id uuid)

CREATE OR REPLACE FUNCTION public.tarefas_pode_na_tarefa(p_acao text, p_tarefa_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((
    select public.tarefas_pode(p_acao, t.responsavel_id, t.criado_por_id, t.time_id)
      from public.tarefas t where t.id = p_tarefa_id), false)
$function$
;

-- tarefas_pode_no_anexo(p_acao text, p_caminho text)

CREATE OR REPLACE FUNCTION public.tarefas_pode_no_anexo(p_acao text, p_caminho text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when p_caminho ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$'
              then public.tarefas_pode_na_tarefa(p_acao, split_part(p_caminho, '/', 1)::uuid)
              else false end
$function$
;

-- tarefas_prazo_da_regra(p_regra regras_tarefa, p_dados jsonb, p_agora timestamp with time zone)

CREATE OR REPLACE FUNCTION public.tarefas_prazo_da_regra(p_regra regras_tarefa, p_dados jsonb, p_agora timestamp with time zone DEFAULT now())
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c_fuso  constant text := 'America/Sao_Paulo';
  v_texto text;
  v_local timestamp := p_agora at time zone c_fuso;
  v_dia   date;
  v_fer   date[];
begin
  if p_regra.prazo_campo is not null then
    v_texto := nullif(btrim(public.tarefas_valor(p_dados, p_regra.prazo_campo) #>> '{}'), '');
    if v_texto ~ '^\d{4}-\d{2}-\d{2}$' then
      return (v_texto::date + time '18:00') at time zone c_fuso;
    elsif v_texto is not null then
      return v_texto::timestamptz;
    end if;
  end if;
  if p_regra.sla_horas_uteis is not null then
    return public.tarefas_prazo_horas_uteis(p_agora, p_regra.sla_horas_uteis);
  elsif p_regra.prazo_dias_uteis is not null then
    -- Depois das 18:00 o expediente acabou: conta a partir do próximo dia útil.
    v_fer := public.tarefas_feriados_do_espelho();
    v_dia := public.tarefas_proximo_dia_util(
      v_local::date + case when v_local::time >= time '18:00' then 1 else 0 end, v_fer);
    return (public.tarefas_somar_dias_uteis(v_dia, p_regra.prazo_dias_uteis, v_fer) + time '18:00') at time zone c_fuso;
  elsif p_regra.prazo_horas_corridas is not null then
    return p_agora + p_regra.prazo_horas_corridas * interval '1 hour';
  end if;
  return null;
end;
$function$
;

-- tarefas_prazo_horas_uteis(p_inicio timestamp with time zone, p_horas numeric)

CREATE OR REPLACE FUNCTION public.tarefas_prazo_horas_uteis(p_inicio timestamp with time zone, p_horas numeric)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c_fuso     constant text := 'America/Sao_Paulo';
  c_abre     constant interval := interval '8 hours';   -- 08:00
  c_fecha    constant interval := interval '18 hours';  -- 18:00
  v_local    timestamp;
  v_dia      date;
  v_resta    numeric;
  v_disponiv numeric;
  v_desde    timestamp;
  v_voltas   int := 0;
begin
  if p_inicio is null or p_horas is null then
    return null;
  end if;
  if p_horas <= 0 then
    return p_inicio;
  end if;
  v_local := p_inicio at time zone c_fuso;
  v_resta := p_horas;

  loop
    v_voltas := v_voltas + 1;
    if v_voltas > 4000 then                             -- ~11 anos de expediente
      raise exception 'prazo_horas_uteis_longe_demais: % horas', p_horas using errcode = '22023';
    end if;

    v_dia := v_local::date;
    if not public.tarefas_eh_dia_util(v_dia) or v_local >= v_dia + c_fecha then
      v_local := (v_dia + 1) + c_abre;                  -- próxima abertura
      continue;
    end if;

    v_desde := greatest(v_local, v_dia + c_abre);
    v_disponiv := extract(epoch from ((v_dia + c_fecha) - v_desde)) / 3600;
    if v_resta <= v_disponiv then
      return (v_desde + (v_resta * interval '1 hour')) at time zone c_fuso;
    end if;
    v_resta := v_resta - v_disponiv;
    v_local := (v_dia + 1) + c_abre;
  end loop;
end;
$function$
;

-- tarefas_preencher_modelo(p_modelo text, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_preencher_modelo(p_modelo text, p_dados jsonb)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_saida text := p_modelo;
  v_marcador text;
  v_valor jsonb;
begin
  if p_modelo is null then return null; end if;
  for v_marcador in select distinct m[1] from regexp_matches(p_modelo, '\{([A-Za-z0-9_.]+)\}', 'g') as m loop
    v_valor := public.tarefas_valor(p_dados, v_marcador);
    v_saida := replace(v_saida, '{' || v_marcador || '}',
                       coalesce(case jsonb_typeof(v_valor) when 'string' then v_valor #>> '{}' else v_valor::text end, ''));
  end loop;
  return v_saida;
end;
$function$
;

-- tarefas_processar_acesso(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb, p_remetente text)

CREATE OR REPLACE FUNCTION public.tarefas_processar_acesso(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb, p_remetente text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_resultado jsonb;
begin
  if p_tipo is null or p_tipo not in ('acesso.provisionar', 'acesso.revogar') then
    raise exception 'tipo_nao_e_de_acesso: %', p_tipo using errcode = '22023';
  end if;
  if p_remetente is distinct from 'dp' then
    raise exception 'acesso_so_pelo_dp' using errcode = '42501';
  end if;
  perform set_config('promo_tarefas.remetente', 'dp', true);
  v_resultado := public.tarefas_processar_evento(p_evento_id, p_tipo, p_origem, p_dados);
  perform set_config('promo_tarefas.remetente', '', true);
  return v_resultado;
end;
$function$
;

-- tarefas_processar_evento(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_processar_evento(p_evento_id uuid, p_tipo text, p_origem text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  r public.regras_tarefa%rowtype;
  v_chave text;
  v_id uuid;
  v_resp uuid;
  v_prazo timestamptz;
  v_criadas uuid[] := '{}';
  v_concluidas uuid[] := '{}';
  v_retidas jsonb := '[]'::jsonb;
  v_avisos jsonb := '[]'::jsonb;
  v_item jsonb;                                        -- dados desta tarefa (com `item`, na regra para_cada)
  v_coluna uuid;
  v_retida uuid;
  v_hint text;
  v_resultado jsonb;
  v_quem jsonb;
  v_aplicado jsonb;
  v_vagas jsonb := '[]'::jsonb;
  v_vagas_fechadas uuid[] := '{}';
  rb record;                                           -- tarefa_robos (criada na seção 8)
  v_robos jsonb := '[]'::jsonb;
  v_exec uuid;
  v_achou boolean;
  v_hora timestamptz := public.tarefas_hora_do_fato(p_dados);   -- 0.23.3
  v_adiantado uuid;
  v_ja_fechadas jsonb := '[]'::jsonb;
  v_fer_id text;                                       -- feriados.id no DP V3
  v_fer_data date;
  v_fer_uf text;
  v_fer_cidade text;
  v_so text[];                                         -- 0.23.3: só estes efeitos (os que falharam antes)
  v_falhas text[] := '{}';
  v_saiu boolean := false;
  v_foto record;                                       -- as listas antes do efeito, para desfazer com ele
  v_historico boolean := false;                        -- 0.23.4
begin
  if p_evento_id is null or coalesce(btrim(p_tipo), '') = '' then
    raise exception 'evento sem evento_id ou tipo' using errcode = '22023';
  end if;

  -- Trava 1: o mesmo evento_id só entra uma vez (repetido = nada a fazer).
  insert into public.tarefa_inbox (evento_id, tipo, origem, dados)
  values (p_evento_id, p_tipo, p_origem, coalesce(p_dados, '{}'::jsonb))
  on conflict (evento_id) do nothing;
  if not found then
    -- 0.23.0: o que ninguém tratou da primeira vez pode ser processado de novo.
    update public.tarefa_inbox set resultado = null
     where evento_id = p_evento_id and processado_em is null and resultado->>'sem_tratador' = 'true';
    if not found then
      -- 0.23.3: efeito que falhou antes é tentado de novo, e só ele, com o aviso como chegou.
      -- Sem a hora do fato, vale a de chegada: refeito agora, ele não pode vencer um mais novo.
      select i.tipo, i.origem, jsonb_build_object('_ocorrido_em', i.recebido_em) || i.dados into p_tipo, p_origem, p_dados
        from public.tarefa_inbox i where i.evento_id = p_evento_id for update;
      select array_agg(e.efeito) into v_so from public.tarefa_inbox_erros e
       where e.evento_id = p_evento_id and e.resolvido_em is null;
      if v_so is null then
        return jsonb_build_object('repetido', true, 'criadas', '[]'::jsonb, 'concluidas', '[]'::jsonb);
      end if;
      v_hora := public.tarefas_hora_do_fato(p_dados);
    end if;
  end if;

  -- 0.23.0: tipo que nada aqui usa fica guardado COM motivo e sem processado_em
  -- (tarefa_inbox_sem_tratador). Antes saía carimbado como processado, sem criar nada.
  if v_so is null and not public.tarefas_trata_tipo(p_tipo) then
    v_resultado := jsonb_build_object('repetido', false, 'criadas', '[]'::jsonb, 'concluidas', '[]'::jsonb,
                                      'sem_tratador', true);
    update public.tarefa_inbox set resultado = v_resultado where evento_id = p_evento_id;
    return v_resultado;
  end if;

  -- 0.23.3: um efeito não derruba o outro. Cada um roda no próprio bloco; o que falha é desfeito
  -- sozinho, fica em `tarefa_inbox_erros` e volta a ser tentado (tarefas_reprocessar_erros). Quem
  -- saiu perde o acesso primeiro. Aviso malformado (classe 22) continua recusado inteiro, para o
  -- remetente saber, menos se ele já tirou o acesso de alguém. acesso.* também é tudo ou nada: refeito
  -- depois, devolveria um papel já revogado.
  if p_tipo like 'colaborador.%' then
    p_dados := public.tarefas_ficha_sem_hora(p_tipo, p_dados);    -- 0.23.4
  end if;
  if v_so is null and p_tipo like 'colaborador.%' then
    v_saiu := public.tarefas_tirar_acesso(p_tipo, p_evento_id, p_dados);
  end if;

  if v_so is null or 'cadastro' = any (v_so) then
  begin
    -- Espelho do calendário do DP V3 (DD-89): o mesmo caminho assinado do inbox,
    -- com a trava 1 acima garantindo que o evento repetido não aplica duas vezes.
    if p_tipo in ('calendario.feriado.criado', 'calendario.feriado.alterado', 'calendario.feriado.removido') then
      if nullif(p_dados->>'data', '') is null then
        raise exception 'calendario_feriado_sem_data' using errcode = '22023';
      end if;
      -- Chave = id do feriado no DP: `ids.dp_feriado_id` do contrato (o inbox junta
      -- `ids` em `dados`); `feriado_id` é como o gatilho do DP manda hoje em `dados`.
      -- Sem id (evento antigo), a chave é a data + abrangência (uf, cidade).
      v_fer_id := coalesce(nullif(btrim(p_dados->>'dp_feriado_id'), ''), nullif(btrim(p_dados->>'feriado_id'), ''));
      v_fer_data := (p_dados->>'data')::date;
      v_fer_uf := nullif(btrim(p_dados->>'uf'), '');
      v_fer_cidade := nullif(btrim(p_dados->>'cidade'), '');
      if p_tipo = 'calendario.feriado.criado' then
        -- `criado` depois de `removido` do mesmo id reativa (removido_em volta a nulo).
        if v_fer_id is not null then
          update public.tarefa_feriados
             set data = v_fer_data, nome = nullif(p_dados->>'nome', ''), origem = nullif(p_dados->>'origem', ''),
                 uf = v_fer_uf, cidade = v_fer_cidade, removido_em = null, atualizado_em = now()
           where dp_feriado_id = v_fer_id;
          if not found then
            -- Linha antiga (sem id) do mesmo dia e lugar: é este feriado, ganha o id.
            update public.tarefa_feriados
               set dp_feriado_id = v_fer_id, nome = nullif(p_dados->>'nome', ''), origem = nullif(p_dados->>'origem', ''),
                   removido_em = null, atualizado_em = now()
             where dp_feriado_id is null and data = v_fer_data
               and coalesce(lower(btrim(uf)), '') = coalesce(lower(v_fer_uf), '')
               and coalesce(lower(btrim(cidade)), '') = coalesce(lower(v_fer_cidade), '');
          end if;
          if not found then
            insert into public.tarefa_feriados (dp_feriado_id, data, nome, origem, uf, cidade)
            values (v_fer_id, v_fer_data, nullif(p_dados->>'nome', ''), nullif(p_dados->>'origem', ''), v_fer_uf, v_fer_cidade)
            on conflict (dp_feriado_id) where dp_feriado_id is not null do update
              set data = excluded.data, nome = excluded.nome, origem = excluded.origem,
                  uf = excluded.uf, cidade = excluded.cidade, removido_em = null, atualizado_em = now();
          end if;
        else
          insert into public.tarefa_feriados (data, nome, origem, uf, cidade)
          values (v_fer_data, nullif(p_dados->>'nome', ''), nullif(p_dados->>'origem', ''), v_fer_uf, v_fer_cidade)
          on conflict (data, coalesce(lower(btrim(uf)), ''), coalesce(lower(btrim(cidade)), '')) where dp_feriado_id is null
          do update set nome = excluded.nome, origem = excluded.origem, removido_em = null, atualizado_em = now();
        end if;
      elsif p_tipo = 'calendario.feriado.alterado' then
        -- `alterado` regrava a linha daquele id (data, nome, origem, uf, cidade) e
        -- NÃO mexe em `removido_em`: feriado removido segue removido (só `criado`
        -- reativa). Sem id não há como saber qual linha mudou.
        if v_fer_id is null then
          raise exception 'calendario_feriado_alterado_sem_id' using errcode = '22023';
        end if;
        update public.tarefa_feriados
           set data = v_fer_data, nome = nullif(p_dados->>'nome', ''), origem = nullif(p_dados->>'origem', ''),
               uf = v_fer_uf, cidade = v_fer_cidade, atualizado_em = now()
         where dp_feriado_id = v_fer_id;
        if not found then
          -- Id que o espelho não conhece (evento fora de ordem): a linha antiga
          -- (sem id) do dia e lugar de destino é este feriado e ganha o id, no
          -- estado em que está; sem ela, entra uma linha nova.
          update public.tarefa_feriados
             set dp_feriado_id = v_fer_id, nome = nullif(p_dados->>'nome', ''), origem = nullif(p_dados->>'origem', ''),
                 atualizado_em = now()
           where dp_feriado_id is null and data = v_fer_data
             and coalesce(lower(btrim(uf)), '') = coalesce(lower(v_fer_uf), '')
             and coalesce(lower(btrim(cidade)), '') = coalesce(lower(v_fer_cidade), '');
        end if;
        if not found then
          insert into public.tarefa_feriados (dp_feriado_id, data, nome, origem, uf, cidade)
          values (v_fer_id, v_fer_data, nullif(p_dados->>'nome', ''), nullif(p_dados->>'origem', ''), v_fer_uf, v_fer_cidade)
          on conflict (dp_feriado_id) where dp_feriado_id is not null do update
            set data = excluded.data, nome = excluded.nome, origem = excluded.origem,
                uf = excluded.uf, cidade = excluded.cidade, atualizado_em = now();
        end if;
        -- O feriado mudou para um dia e lugar onde já havia linha antiga (sem id):
        -- vale a linha com id; a antiga sai de cena por `removido_em`, nunca apagada.
        -- Só quando a linha com id está ativa — removida, ela não substitui ninguém.
        update public.tarefa_feriados set removido_em = now(), atualizado_em = now()
         where dp_feriado_id is null and removido_em is null and data = v_fer_data
           and coalesce(lower(btrim(uf)), '') = coalesce(lower(v_fer_uf), '')
           and coalesce(lower(btrim(cidade)), '') = coalesce(lower(v_fer_cidade), '')
           and exists (select 1 from public.tarefa_feriados f
                        where f.dp_feriado_id = v_fer_id and f.removido_em is null);
      else
        -- Remoção nunca apaga: marca `removido_em` só no feriado daquele id.
        if v_fer_id is not null then
          update public.tarefa_feriados set removido_em = now(), atualizado_em = now()
           where dp_feriado_id = v_fer_id and removido_em is null;
        end if;
        if v_fer_id is null
           or not exists (select 1 from public.tarefa_feriados f where f.dp_feriado_id = v_fer_id) then
          -- Id que o espelho não conhece (linha antiga, gravada sem id) ou evento
          -- antigo sem id: vale a linha sem id do mesmo dia e lugar. Evento sem id
          -- e sem lugar tira as linhas sem id do dia, como sempre foi.
          update public.tarefa_feriados set removido_em = now(), atualizado_em = now()
           where dp_feriado_id is null and removido_em is null and data = v_fer_data
             and ((v_fer_id is null and v_fer_uf is null and v_fer_cidade is null)
               or (coalesce(lower(btrim(uf)), '') = coalesce(lower(v_fer_uf), '')
                   and coalesce(lower(btrim(cidade)), '') = coalesce(lower(v_fer_cidade), '')));
        end if;
      end if;
    end if;

    -- Quem é quem (A-08..A-10), pelo mesmo caminho assinado e com a mesma trava 1:
    -- cargo, chefe e situação do DP; papéis do promo-acessos; dono da carteira do Singu.
    if p_tipo in ('colaborador.criado', 'colaborador.atualizado', 'colaborador.cargo.alterado', 'colaborador.desligado') then
      v_aplicado := public.tarefas_aplicar_colaborador(p_tipo, p_dados);
    elsif p_tipo like 'ferias.%' then
      v_aplicado := public.tarefas_aplicar_ferias(p_tipo, p_dados);
    elsif p_tipo in ('acesso.provisionar', 'acesso.revogar') then
      v_aplicado := public.tarefas_aplicar_acesso(p_tipo, p_evento_id, p_dados);
    elsif p_tipo = 'singu.carteira.transferida' then
      v_aplicado := public.tarefas_aplicar_carteira(p_evento_id, p_dados);
    end if;
  exception when others then
    if v_so is null and not v_saiu and (left(sqlstate, 2) = '22' or p_tipo like 'acesso.%') then
      raise;
    end if;
    v_aplicado := null;
    v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'cadastro', sqlerrm);
  end;
  end if;
  if (p_tipo like 'colaborador.%' or p_tipo like 'acesso.%' or p_tipo like 'ferias.%')
     and (v_so is null or 'papeis' = any (v_so)) then
    begin
      v_vagas_fechadas := public.tarefas_fechar_papeis_preenchidos(p_tipo);
    exception when others then
      v_vagas_fechadas := '{}';
      v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'papeis', sqlerrm);
    end;
  end if;

  -- 0.23.4: aviso de antes de este sistema passar a receber. O espelho acima já ficou em dia, pela hora
  -- do fato; pedido, regra e robô não rodam: não nasce tarefa de coisa velha e ninguém é avisado.
  -- O gatilho do próprio sistema na outbox não manda a marca: vale a que está gravada no aviso.
  v_historico := coalesce(p_dados->>'_historico', '') = 'true';
  if not v_historico and to_regclass('public.outbox') is not null then
    v_historico := exists (select 1 from public.outbox o where o.evento_id = p_evento_id and o.historico);
  end if;

  -- Pedido de outro sistema (A-20, robô "criar tarefa" de lá): tarefa.solicitada v1.
  -- O mesmo pedido (sistema_dono + solicitacao_id) vira uma tarefa só, mesmo com outro evento_id.
  if p_tipo = 'tarefa.solicitada' and not v_historico and (v_so is null or 'solicitada' = any (v_so)) then
  begin
    if nullif(btrim(p_dados->>'sistema_destino'), '') is null or nullif(btrim(p_dados->>'titulo'), '') is null
       or nullif(btrim(p_dados->>'solicitacao_id'), '') is null then
      raise exception 'tarefa_solicitada_incompleta' using errcode = '22023';
    end if;
    v_chave := 'solicitada:' || coalesce(p_dados->>'sistema_dono', p_origem) || ':' || (p_dados->>'solicitacao_id');
    if not exists (select 1 from public.tarefas t where t.chave_idempotencia = v_chave) then
      v_quem := public.tarefas_resolver_responsavel(
        case when public.tarefas_responsavel_valido(p_dados->'responsavel') then p_dados->'responsavel'
             else '{"tipo":"fila"}'::jsonb end,
        p_dados, p_dados->>'time_id');
      insert into public.tarefas (
        sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, status, prioridade,
        prazo, sla_horas_uteis, origem_evento, origem_evento_id, pedido_id, tarefa_mae_sistema, tarefa_mae_id,
        chave_idempotencia
      ) values (
        p_dados->>'sistema_destino', coalesce(nullif(p_dados->>'tipo', ''), 'solicitada'),
        left(p_dados->>'titulo', 300), p_dados->>'descricao',
        nullif(v_quem->>'colaborador_id', '')::uuid, v_quem->>'origem', p_dados->>'time_id', 'todo',
        case when p_dados->>'prioridade' in ('low', 'medium', 'high', 'urgent') then p_dados->>'prioridade' else 'medium' end,
        case when jsonb_typeof(p_dados->'prazo_horas_uteis') = 'number'
             then public.tarefas_prazo_horas_uteis(now(), (p_dados->>'prazo_horas_uteis')::numeric) end,
        case when jsonb_typeof(p_dados->'prazo_horas_uteis') = 'number' then (p_dados->>'prazo_horas_uteis')::numeric end,
        p_tipo, p_evento_id, nullif(p_dados->>'pedido_id', '')::uuid,
        p_dados->>'sistema_dono', nullif(p_dados->>'tarefa_mae_id', '')::uuid, v_chave
      )
      on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing
      returning id into v_id;
      if v_id is not null then
        v_criadas := v_criadas || v_id;
      end if;
    end if;
  exception when others then
    if v_so is null and left(sqlstate, 2) = '22' then
      raise;
    end if;
    v_criadas := '{}';
    v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'solicitada', sqlerrm);
  end;
  end if;

  -- Regra que escreve {nome} no título usa o mesmo nome do espelho: o social, se houver (0.23.2).
  if p_tipo like 'colaborador.%' and p_dados ? 'nome' then
    p_dados := coalesce((
      select p_dados || jsonb_build_object('nome', u.nome)
        from public.acesso_usuario u
       where u.nome is not null
         and u.dp_colaborador_id = coalesce(nullif(p_dados->>'colaborador_id', ''), nullif(p_dados->>'dp_colaborador_id', ''))::uuid
    ), p_dados);
  end if;

  -- Criar
  for r in select * from public.regras_tarefa where ativa and evento = p_tipo and not v_historico order by criado_em, id loop
    continue when v_so is not null and not ('criar:' || r.id) = any (v_so);
    select v_criadas as criadas, v_retidas as retidas, v_avisos as avisos, v_ja_fechadas as ja_fechadas, v_vagas as vagas into v_foto;
    begin
      -- 0.23.0: uma tarefa por elemento da lista (para_cada). Lista que não veio não pode
      -- passar calada: ex.: pedido.formalizado v1, que não traz itens.
      if r.para_cada is not null and coalesce(jsonb_typeof(public.tarefas_valor(p_dados, r.para_cada)), '') <> 'array' then
        v_avisos := v_avisos || jsonb_build_object('regra_id', r.id, 'motivo', 'lista_ausente', 'campo', r.para_cada);
      end if;
      for v_item in select d from public.tarefas_dados_por_item(r.para_cada, p_dados) as d loop
        continue when not public.tarefas_avaliar_condicao(r.condicao, v_item);
        v_chave := r.id::text || ':' || coalesce(nullif(public.tarefas_preencher_modelo(r.chave_negocio, v_item), ''), p_evento_id::text);
        -- O que abre e o que conclui podem chegar juntos, em duas conexões: um espera o outro.
        perform pg_advisory_xact_lock(hashtextextended('promo_tarefas:fato:' || v_chave, 0));
        -- Mesmo fato já virou tarefa: nem resolve o responsável (o rodízio não anda à toa).
        continue when exists (select 1 from public.tarefas t where t.chave_idempotencia = v_chave);
        -- O fim deste fato já chegou, e é posterior a ele: não há o que fazer (0.23.3).
        select f.evento_id into v_adiantado from public.tarefa_fechamentos_adiantados f
         where f.regra_id = r.id and f.chave = v_chave and f.ocorrido_em >= v_hora;
        if found then
          v_ja_fechadas := v_ja_fechadas || jsonb_build_object('regra_id', r.id, 'evento_id', v_adiantado);
          continue;
        end if;
        -- A-08..A-10: fixo, campo, papel, chefe imediato, rodízio, carteira ou fila
        -- (e a distribuição do quadro, quando a regra manda para a fila).
        v_quem := public.tarefas_resolver_responsavel(r.responsavel, v_item, r.time_id, r.quadro_id);
        v_resp := nullif(v_quem->>'colaborador_id', '')::uuid;
        -- Prazo: data pronta no evento vence; senão, o prazo da regra (RB-005 · DD-89, §0.1).
        v_prazo := public.tarefas_prazo_da_regra(r, v_item);

        -- Trava 2: mesma chave de negócio por regra = mesma tarefa.
        -- A-05: coluna cheia não perde o fato nem trava o remetente: a tarefa nasce
        -- fora da coluna (coluna_id nulo, coluna_retida_id = a pedida) e entra em `retidas`.
        v_coluna := r.coluna_id;
        v_retida := null;
        loop
          begin
            insert into public.tarefas (
              sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, quadro_id, coluna_id, coluna_retida_id,
              status, prioridade, prazo, sla_horas_uteis, origem_evento, origem_evento_id,
              ref_tipo, ref_id, pedido_id, item_id, os_id, compra_id,
              regra_id, conclusao, evento_conclusao, campos_travados, chave_idempotencia, origem_ocorrido_em
            ) values (
              r.sistema, r.tipo,
              public.tarefas_preencher_modelo(r.titulo_modelo, v_item),
              public.tarefas_preencher_modelo(r.descricao_modelo, v_item),
              v_resp, v_quem->>'origem', r.time_id, r.quadro_id, v_coluna, v_retida,
              coalesce((select c.status from public.tarefa_colunas c where c.id = r.coluna_id), 'todo'),
              r.prioridade, v_prazo, r.sla_horas_uteis, p_tipo, p_evento_id,
              v_item->>'ref_tipo',
              nullif(v_item->>'ref_id', '')::uuid, nullif(v_item->>'pedido_id', '')::uuid,
              nullif(v_item->>'item_id', '')::uuid, nullif(v_item->>'os_id', '')::uuid,
              nullif(v_item->>'compra_id', '')::uuid,
              r.id, r.conclusao, r.evento_conclusao, r.campos_travados, v_chave, v_hora
            )
            on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing
            returning id into v_id;
            exit;
          exception when sqlstate 'P0001' then
            get stacked diagnostics v_hint = pg_exception_hint;
            if v_hint is distinct from 'coluna_cheia' or v_coluna is null then
              raise;
            end if;
            v_retida := v_coluna;
            v_coluna := null;
          end;
        end loop;
        if v_id is not null and v_retida is not null then
          v_retidas := v_retidas || jsonb_build_object('tarefa_id', v_id, 'coluna_id', v_retida, 'motivo', 'coluna_cheia');
        end if;

        if v_id is not null then
          insert into public.tarefa_checklist (tarefa_id, item, obrigatorio, posicao)
          select v_id, i->>'item', coalesce((i->>'obrigatorio')::boolean, false), (ord - 1)::int
            from jsonb_array_elements(r.checklist_modelo) with ordinality as t(i, ord);
          v_criadas := v_criadas || v_id;
          -- Papel vago (A-08): a tarefa fica na fila e o coordenador recebe (uma) "definir responsável".
          if v_quem ? 'papel_vago' then
            v_vagas := v_vagas || jsonb_build_object('tarefa_id', v_id, 'papel', v_quem->>'papel_vago',
              'vaga_tarefa_id', public.tarefas_abrir_papel_vago(v_quem->>'papel_vago', v_quem->>'escopo',
                                                                v_quem->>'sistema_papel', r.sistema, r.time_id, p_evento_id));
          end if;
        end if;
      end loop;
    exception when others then
      v_criadas := v_foto.criadas; v_retidas := v_foto.retidas; v_avisos := v_foto.avisos;
      v_ja_fechadas := v_foto.ja_fechadas; v_vagas := v_foto.vagas;
      v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'criar:' || r.id, sqlerrm);
    end;
  end loop;

  -- Concluir (trava 3: tarefa já concluída ignora o evento repetido do mesmo fato).
  perform set_config('promo_tarefas.via_evento', 'sim', true);
  for r in select * from public.regras_tarefa where ativa and evento_conclusao = p_tipo and not v_historico order by criado_em, id loop
    continue when v_so is not null and not ('concluir:' || r.id) = any (v_so);
    select v_concluidas as concluidas into v_foto;
    begin
      continue when not public.tarefas_avaliar_condicao(r.condicao_conclusao, p_dados);   -- 0.23.0
      v_chave := nullif(public.tarefas_preencher_modelo(r.chave_negocio, p_dados), '');
      continue when v_chave is null;
      v_chave := r.id::text || ':' || v_chave;
      perform pg_advisory_xact_lock(hashtextextended('promo_tarefas:fato:' || v_chave, 0));
      for v_id in
        update public.tarefas t
           set status = 'done',
               -- A-06: o fato que fechou a tarefa É o resultado (quem escreveu antes, fica).
               resultado = coalesce(nullif(btrim(t.resultado), ''), 'Concluída pelo evento ' || p_tipo)
         where t.regra_id = r.id
           and t.chave_idempotencia = v_chave
           and t.status not in ('done', 'cancelled')
           -- 0.23.3: fim atrasado, de antes do fato que abriu a tarefa, não a fecha.
           and (v_hora is null or t.origem_ocorrido_em is null or t.origem_ocorrido_em <= v_hora)
        returning t.id
      loop
        v_concluidas := v_concluidas || v_id;
      end loop;
      -- 0.23.3: o fim chegou e ainda não há tarefa: fica anotado para quando o começo chegar.
      if v_hora is not null and not exists (select 1 from public.tarefas t where t.chave_idempotencia = v_chave) then
        insert into public.tarefa_fechamentos_adiantados as f (regra_id, chave, evento_id, evento_tipo, ocorrido_em)
        values (r.id, v_chave, p_evento_id, p_tipo, v_hora)
        on conflict (regra_id, chave) do update
          set evento_id = excluded.evento_id, evento_tipo = excluded.evento_tipo,
              ocorrido_em = excluded.ocorrido_em, recebido_em = now()
          where excluded.ocorrido_em > f.ocorrido_em;
      end if;
    exception when others then
      v_concluidas := v_foto.concluidas;
      v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'concluir:' || r.id, sqlerrm);
    end;
  end loop;
  perform set_config('promo_tarefas.via_evento', '', true);

  -- Mover por evento (A-22): robô com gatilho 'evento' acha a tarefa aberta da regra
  -- pela mesma chave de negócio e roda na hora (ex.: credito.decidido move o pedido
  -- para "Liberado"). O mesmo fato com outro evento_id não roda de novo (chave da
  -- execução); sem tarefa aberta, fica registrado "nada_a_mover" no resultado.
  for rb in select * from public.tarefa_robos x where x.ativo and x.gatilho = 'evento' and x.evento = p_tipo and not v_historico
             order by x.criado_em, x.id loop
    continue when v_so is not null and not ('robo:' || rb.id) = any (v_so);
    select v_robos as robos into v_foto;
    begin
      v_chave := nullif(public.tarefas_preencher_modelo(rb.chave_negocio, p_dados), '');
      v_achou := false;
      if v_chave is not null then
        for v_id in select t.id from public.tarefas t
                     where t.regra_id = rb.regra_id and t.chave_idempotencia = rb.regra_id::text || ':' || v_chave
                       and t.status not in ('done', 'cancelled') loop
          v_achou := true;
          v_exec := public.tarefas_robo_enfileirar(rb.id, rb.versao, v_id, 'evento',
            'robo:' || rb.id || ':' || v_id || ':evento:' || v_chave,
            jsonb_build_object('evento', p_dados, 'evento_id', p_evento_id, 'evento_tipo', p_tipo));
          v_robos := v_robos || case when v_exec is null
            then jsonb_build_object('robo_id', rb.id, 'tarefa_id', v_id, 'repetido', true)
            else jsonb_build_object('robo_id', rb.id, 'tarefa_id', v_id, 'execucao_id', v_exec,
                                    'status', public.tarefas_robo_executar(v_exec)) end;
        end loop;
      end if;
      if not v_achou then
        v_robos := v_robos || jsonb_build_object('robo_id', rb.id, 'nada_a_mover', true,
                                                 'motivo', case when v_chave is null then 'sem_chave' else 'sem_tarefa_aberta' end);
      end if;
    exception when others then
      v_robos := v_foto.robos;
      v_falhas := v_falhas || public.tarefas_efeito_falhou(p_evento_id, 'robo:' || rb.id, sqlerrm);
    end;
  end loop;

  v_resultado := jsonb_build_object('repetido', false,
                                    'criadas', to_jsonb(v_criadas),
                                    'concluidas', to_jsonb(v_concluidas));
  if jsonb_array_length(v_retidas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('retidas', v_retidas);
  end if;
  if jsonb_array_length(v_avisos) > 0 then
    v_resultado := v_resultado || jsonb_build_object('avisos', v_avisos);
  end if;
  if jsonb_array_length(v_ja_fechadas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('ja_fechadas', v_ja_fechadas);
  end if;
  if v_aplicado is not null then
    v_resultado := v_resultado || jsonb_build_object('aplicado', v_aplicado);
  end if;
  if jsonb_array_length(v_vagas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('papeis_vagos', v_vagas);
  end if;
  if cardinality(v_vagas_fechadas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('vagas_fechadas', to_jsonb(v_vagas_fechadas));
  end if;
  if jsonb_array_length(v_robos) > 0 then
    v_resultado := v_resultado || jsonb_build_object('robos', v_robos);
  end if;
  -- O texto do erro fica só na tabela: esta resposta volta para quem mandou.
  if cardinality(v_falhas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('efeitos_com_erro', to_jsonb(v_falhas));
  end if;
  if v_so is not null then
    -- Deu certo agora, ou a regra foi desligada nesse meio-tempo: não há mais o que refazer.
    update public.tarefa_inbox_erros set resolvido_em = now()
     where evento_id = p_evento_id and efeito = any (v_so) and not efeito = any (v_falhas);
    update public.tarefa_inbox
       set resultado = (coalesce(resultado, '{}'::jsonb) - 'efeitos_com_erro')
                       || jsonb_strip_nulls(jsonb_build_object('efeitos_com_erro', v_resultado->'efeitos_com_erro'))
                       || jsonb_build_object('refeito', v_resultado)
     where evento_id = p_evento_id;
    return v_resultado;
  end if;
  update public.tarefa_inbox set processado_em = now(), resultado = v_resultado where evento_id = p_evento_id;
  return v_resultado;
end;
$function$
;

-- tarefas_proximo_dia_util(p_data date, p_feriados date[])

CREATE OR REPLACE FUNCTION public.tarefas_proximo_dia_util(p_data date, p_feriados date[])
 RETURNS date
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_dia date := p_data;
begin
  if p_data is null then
    return null;
  end if;
  for i in 1..3700 loop
    if public.tarefas_dia_util(v_dia, p_feriados) then
      return v_dia;
    end if;
    v_dia := v_dia + 1;
  end loop;
  raise exception 'sem_dia_util_em_10_anos: %', p_data using errcode = '22023';
end;
$function$
;

-- tarefas_publicar_ponte(t tarefas, p_status_anterior text, p_prazo_anterior timestamp with time zone)

CREATE OR REPLACE FUNCTION public.tarefas_publicar_ponte(t tarefas, p_status_anterior text, p_prazo_anterior timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_base   jsonb;
  v_ids    jsonb;
  v_chave  text;
  v_prazo  timestamptz;
  v_atraso numeric;
  v_id     text;                       -- eventos_publicar devolve TEXT (id ou 'sem_destino_ativo')
begin
  if p_status_anterior is null or t.status = p_status_anterior
     or not (t.status in ('done', 'cancelled') or p_status_anterior in ('done', 'cancelled')) then
    return null;
  end if;
  if to_regprocedure('public.eventos_publicar(text,text,jsonb,jsonb,text,integer)') is null then
    return null;
  end if;

  v_base := jsonb_build_object(
    'sistema_dono', t.sistema,
    'versao_dono', t.versao,
    'titulo', t.titulo,
    'tipo', t.tipo,
    'origem', public.tarefas_origem(t.regra_id, t.criado_por_id, t.responsavel_id),
    'responsavel_colaborador_id', t.responsavel_id);
  v_ids := jsonb_strip_nulls(jsonb_build_object('tarefa_dono_id', t.id, 'dp_colaborador_id', t.responsavel_id));
  v_chave := 'tarefa:' || t.id || ':v' || t.versao;

  if p_status_anterior in ('done', 'cancelled') then
    v_id := public.eventos_publicar(
      'tarefa.reaberta', t.sistema,
      jsonb_strip_nulls(v_base || jsonb_build_object(
        'prazo', case when isfinite(t.prazo) then t.prazo end,
        'reaberta_em', t.status_mudou_em,
        'status_anterior', p_status_anterior)),
      v_ids, v_chave, 1);
  end if;

  if t.status in ('done', 'cancelled') then
    -- Atraso medido aqui, no dono, na regua de horas uteis; o consumidor nao recalcula.
    v_prazo := coalesce(p_prazo_anterior, t.prazo);
    if not isfinite(v_prazo) then
      v_prazo := null;
    end if;
    begin
      v_atraso := round(public.tarefas_horas_uteis_entre(v_prazo, t.concluida_em), 2);
    exception when sqlstate '22023' then
      v_atraso := null;
    end;
    v_id := public.eventos_publicar(
      case t.status when 'done' then 'tarefa.concluida' else 'tarefa.cancelada' end, t.sistema,
      jsonb_strip_nulls(v_base || jsonb_build_object(
        'prazo', v_prazo,
        'concluida_em', t.concluida_em,
        'atraso_horas_uteis', v_atraso,
        'regra_id', t.regra_id,
        'motivo_cancelamento', case when t.status = 'cancelled' then nullif(btrim(t.motivo_cancelamento), '') end)),
      v_ids, v_chave, 2);
  end if;
  return v_id;
end;
$function$
;

-- tarefas_registrar_evento()

CREATE OR REPLACE FUNCTION public.tarefas_registrar_evento()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_tipo text;
begin
  if tg_op = 'INSERT' then
    v_tipo := 'tarefa.criada';
  elsif new.status is distinct from old.status and new.status = 'done' then
    v_tipo := 'tarefa.concluida';
  elsif new.status is distinct from old.status and new.status = 'cancelled' then
    v_tipo := 'tarefa.cancelada';
  else
    v_tipo := 'tarefa.atualizada';
  end if;
  insert into public.tarefa_eventos (tarefa_id, tipo, versao, autor_id, dados)
  values (new.id, v_tipo, new.versao, public.tarefas_meu_colaborador_id(),
          jsonb_strip_nulls(jsonb_build_object(
            'status', new.status, 'responsavel_id', new.responsavel_id, 'prazo', new.prazo,
            -- A-03/A-04/A-06: o histórico do painel mostra a coluna, o motivo da perda,
            -- o resultado e o cronômetro sem ler outra tabela.
            'coluna_id', new.coluna_id,
            'motivo_cancelamento', case when new.status = 'cancelled' then new.motivo_cancelamento end,
            'resultado', case when new.status = 'done' then new.resultado end,
            'cronometro', case when tg_op = 'UPDATE'
                                and (new.cronometro_iniciado_em is null) <> (old.cronometro_iniciado_em is null)
                               then case when new.cronometro_iniciado_em is null then 'pausado' else 'iniciado' end end,
            'tempo_gasto_minutos', case when tg_op = 'UPDATE'
                                         and new.tempo_gasto_minutos is distinct from old.tempo_gasto_minutos
                                        then new.tempo_gasto_minutos end)));
  if tg_op = 'UPDATE' then
    perform public.tarefas_publicar_ponte(new, old.status, old.prazo);
  end if;
  return new;
end;
$function$
;

-- tarefas_regra_remover(p_id uuid, p_apagar boolean)

CREATE OR REPLACE FUNCTION public.tarefas_regra_remover(p_id uuid, p_apagar boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_time text;
  v_usos integer;
begin
  select r.time_id into v_time from public.regras_tarefa r where r.id = p_id;
  if v_time is null then
    return jsonb_build_object('ok', false, 'error', 'regra_nao_encontrada');
  end if;
  if not public.tarefas_pode_configurar(v_time) then
    return jsonb_build_object('ok', false, 'error', 'sem_permissao');
  end if;
  if not p_apagar then
    update public.regras_tarefa set ativa = false, atualizado_em = now() where id = p_id;
    return jsonb_build_object('ok', true, 'desligada', true);
  end if;
  select count(*) into v_usos from public.tarefas t where t.regra_id = p_id;
  if v_usos > 0 then
    return jsonb_build_object('ok', false, 'error', 'regra_com_tarefas', 'tarefas', v_usos);
  end if;
  delete from public.regras_tarefa where id = p_id;
  return jsonb_build_object('ok', true, 'apagada', true);
end;
$function$
;

-- tarefas_regra_salvar(p_regra jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_regra_salvar(p_regra jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid := nullif(p_regra->>'id', '')::uuid;
  v_time text := nullif(btrim(coalesce(p_regra->>'time_id', '')), '');
  v_time_atual text;
  v_cond jsonb := coalesce(p_regra->'condicao', '[]'::jsonb);
  v_resp jsonb := coalesce(p_regra->'responsavel', '{"tipo":"fila"}'::jsonb);
  v_check jsonb := coalesce(p_regra->'checklist_modelo', '[]'::jsonb);
  v_concl text := coalesce(nullif(p_regra->>'conclusao', ''), 'manual');
  v_evento_concl text := nullif(btrim(coalesce(p_regra->>'evento_conclusao', '')), '');
  v_chave text := nullif(btrim(coalesce(p_regra->>'chave_negocio', '')), '');
  v_sla numeric := nullif(p_regra->>'sla_horas_uteis', '')::numeric;
  -- 0.23.0. A tela antiga não manda estes quatro: ausente = fica como está.
  v_dias integer := nullif(p_regra->>'prazo_dias_uteis', '')::integer;
  v_corridas numeric := nullif(p_regra->>'prazo_horas_corridas', '')::numeric;
  v_para_cada text := nullif(btrim(coalesce(p_regra->>'para_cada', '')), '');
  v_cond_concl jsonb := coalesce(p_regra->'condicao_conclusao', '[]'::jsonb);
begin
  if v_time is null then
    return jsonb_build_object('ok', false, 'error', 'time_obrigatorio');
  end if;
  -- Alterar regra existente exige poder no time ATUAL dela e no time de destino:
  -- sem isso um coordenador moveria a regra de outro time para o seu.
  if v_id is not null then
    select r.time_id into v_time_atual from public.regras_tarefa r where r.id = v_id;
    if v_time_atual is null then
      return jsonb_build_object('ok', false, 'error', 'regra_nao_encontrada');
    end if;
    if not public.tarefas_pode_configurar(v_time_atual) then
      return jsonb_build_object('ok', false, 'error', 'sem_permissao');
    end if;
  end if;
  if not public.tarefas_pode_configurar(v_time) then
    return jsonb_build_object('ok', false, 'error', 'sem_permissao');
  end if;

  if length(btrim(coalesce(p_regra->>'sistema', ''))) = 0
     or length(btrim(coalesce(p_regra->>'nome', ''))) = 0
     or length(btrim(coalesce(p_regra->>'evento', ''))) = 0
     or length(btrim(coalesce(p_regra->>'tipo', ''))) = 0
     or length(btrim(coalesce(p_regra->>'titulo_modelo', ''))) = 0 then
    return jsonb_build_object('ok', false, 'error', 'campo_obrigatorio_vazio');
  end if;
  if not public.tarefas_condicao_valida(v_cond) then
    return jsonb_build_object('ok', false, 'error', 'condicao_invalida');
  end if;
  if not public.tarefas_responsavel_valido(v_resp) then
    return jsonb_build_object('ok', false, 'error', 'responsavel_invalido');
  end if;
  if jsonb_typeof(v_check) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'checklist_invalido');
  end if;
  if v_concl not in ('manual', 'por_evento', 'no_dono') then
    return jsonb_build_object('ok', false, 'error', 'conclusao_invalida');
  end if;
  if coalesce(nullif(p_regra->>'prioridade', ''), 'medium')
       not in ('low', 'medium', 'high', 'urgent') then
    return jsonb_build_object('ok', false, 'error', 'prioridade_invalida');
  end if;
  if v_sla <= 0 or v_dias < 0 or v_corridas <= 0 then
    return jsonb_build_object('ok', false, 'error', 'sla_invalido');
  end if;
  if not public.tarefas_condicao_valida(v_cond_concl) then
    return jsonb_build_object('ok', false, 'error', 'condicao_invalida');
  end if;
  -- Os dois checks de coerência da tabela, antecipados com nome de erro legível.
  if v_concl = 'por_evento' and v_evento_concl is null then
    return jsonb_build_object('ok', false, 'error', 'evento_conclusao_obrigatorio');
  end if;
  if v_chave is null and (v_evento_concl is not null or v_para_cada is not null
       or (not p_regra ? 'para_cada' and exists (select 1 from public.regras_tarefa r where r.id = v_id and r.para_cada is not null))) then
    return jsonb_build_object('ok', false, 'error', 'chave_negocio_obrigatoria');
  end if;

  if v_id is null then
    insert into public.regras_tarefa (
      sistema, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id,
      quadro_id, coluna_id, responsavel, sla_horas_uteis, prazo_campo, checklist_modelo,
      chave_negocio, conclusao, evento_conclusao, prioridade, campos_travados, ativa, chave_regra,
      prazo_dias_uteis, prazo_horas_corridas, para_cada, condicao_conclusao)
    values (
      btrim(p_regra->>'sistema'), btrim(p_regra->>'nome'), btrim(p_regra->>'evento'),
      v_cond, btrim(p_regra->>'tipo'), btrim(p_regra->>'titulo_modelo'),
      nullif(btrim(coalesce(p_regra->>'descricao_modelo', '')), ''), v_time,
      nullif(p_regra->>'quadro_id', '')::uuid, nullif(p_regra->>'coluna_id', '')::uuid,
      v_resp, v_sla, nullif(btrim(coalesce(p_regra->>'prazo_campo', '')), ''), v_check,
      v_chave, v_concl, v_evento_concl,
      coalesce(nullif(p_regra->>'prioridade', ''), 'medium'),
      coalesce((select array(select jsonb_array_elements_text(p_regra->'campos_travados'))), '{}'),
      coalesce((p_regra->>'ativa')::boolean, true),
      nullif(btrim(coalesce(p_regra->>'chave_regra', '')), ''),
      v_dias, v_corridas, v_para_cada, v_cond_concl)
    returning id into v_id;
  else
    update public.regras_tarefa set
      sistema = btrim(p_regra->>'sistema'),
      nome = btrim(p_regra->>'nome'),
      evento = btrim(p_regra->>'evento'),
      condicao = v_cond,
      tipo = btrim(p_regra->>'tipo'),
      titulo_modelo = btrim(p_regra->>'titulo_modelo'),
      descricao_modelo = nullif(btrim(coalesce(p_regra->>'descricao_modelo', '')), ''),
      time_id = v_time,
      quadro_id = nullif(p_regra->>'quadro_id', '')::uuid,
      coluna_id = nullif(p_regra->>'coluna_id', '')::uuid,
      responsavel = v_resp,
      sla_horas_uteis = v_sla,
      prazo_campo = nullif(btrim(coalesce(p_regra->>'prazo_campo', '')), ''),
      checklist_modelo = v_check,
      chave_negocio = v_chave,
      conclusao = v_concl,
      evento_conclusao = v_evento_concl,
      prioridade = coalesce(nullif(p_regra->>'prioridade', ''), 'medium'),
      campos_travados =
        coalesce((select array(select jsonb_array_elements_text(p_regra->'campos_travados'))), '{}'),
      ativa = coalesce((p_regra->>'ativa')::boolean, true),
      prazo_dias_uteis = case when p_regra ? 'prazo_dias_uteis' then v_dias else prazo_dias_uteis end,
      prazo_horas_corridas = case when p_regra ? 'prazo_horas_corridas' then v_corridas else prazo_horas_corridas end,
      para_cada = case when p_regra ? 'para_cada' then v_para_cada else para_cada end,
      condicao_conclusao = case when p_regra ? 'condicao_conclusao' then v_cond_concl else condicao_conclusao end,
      atualizado_em = now()
    where id = v_id;
  end if;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$function$
;

-- tarefas_regras_ligar(p_sistema text, p_chaves text[], p_ligar boolean)

CREATE OR REPLACE FUNCTION public.tarefas_regras_ligar(p_sistema text, p_chaves text[], p_ligar boolean DEFAULT true)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_n integer;
begin
  if coalesce(cardinality(p_chaves), 0) = 0 then
    raise exception 'chaves_obrigatorias' using errcode = '22023',
      hint = 'diga quais: tarefas_regras_ligar(''supply'', array[''R-20''])';
  end if;
  update public.regras_tarefa r set ativa = p_ligar, atualizado_em = now()
   where r.sistema = lower(btrim(p_sistema)) and r.chave_regra = any (p_chaves) and r.ativa is distinct from p_ligar;
  get diagnostics v_n = row_count;
  return v_n;
end;
$function$
;

-- tarefas_regras_semear(p_sistema text)

CREATE OR REPLACE FUNCTION public.tarefas_regras_semear(p_sistema text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_sis     text := lower(btrim(coalesce(p_sistema, '')));
  s         jsonb;
  v_quadro  public.tarefa_quadros%rowtype;
  v_coluna  uuid;
  v_criadas text[] := '{}';
  v_havia   text[] := '{}';
  v_sem_quadro text[] := '{}';
begin
  if not exists (select 1 from public.tarefas_regras_semente(v_sis)) then
    raise exception 'sistema_sem_regra_na_semente: %', p_sistema using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('promo_tarefas:semente:' || v_sis, 0));
  for s in select x from public.tarefas_regras_semente(v_sis) as x loop
    if exists (select 1 from public.regras_tarefa r
                where r.sistema = v_sis
                  and (r.chave_regra = s->>'chave_regra'
                       or (r.chave_regra is null and r.evento = s->>'evento'
                           and starts_with(r.nome, 'R-' || lpad(s->>'regra', 2, '0') || ' ')))) then
      v_havia := v_havia || (s->>'chave_regra');
      continue;
    end if;
    v_quadro := null;
    v_coluna := null;
    select q.* into v_quadro from public.tarefa_quadros q
     where q.sistema = v_sis and q.slug = s->>'quadro' and q.ativo;
    if v_quadro.id is null then
      v_sem_quadro := v_sem_quadro || (s->>'chave_regra');
    else
      select c.id into v_coluna from public.tarefa_colunas c
       where c.quadro_id = v_quadro.id and c.ativo and c.status in ('todo', 'backlog')
       order by (c.nome = s->>'coluna') desc nulls last, (c.status = 'todo') desc, c.posicao, c.id
       limit 1;
    end if;
    insert into public.regras_tarefa (
      sistema, chave_regra, nome, evento, condicao, tipo, titulo_modelo, descricao_modelo, time_id, quadro_id, coluna_id,
      responsavel, sla_horas_uteis, prazo_dias_uteis, prazo_horas_corridas, prazo_campo, checklist_modelo, chave_negocio,
      conclusao, evento_conclusao, condicao_conclusao, para_cada, prioridade, ativa)
    values (
      v_sis, s->>'chave_regra', s->>'nome', s->>'evento',
      -- Folha sozinha vira grupo: é o formato que o check da tabela aceita.
      case when s->'condicao' ? 'campo' then jsonb_build_array(s->'condicao') else coalesce(s->'condicao', '[]'::jsonb) end,
      s->>'tipo', s->>'titulo_modelo', s->>'descricao_modelo', coalesce(v_quadro.time_id, s->>'time_id'), v_quadro.id, v_coluna,
      s->'responsavel', (s->>'sla_horas_uteis')::numeric, (s->>'prazo_dias_uteis')::integer, (s->>'prazo_horas_corridas')::numeric,
      s->>'prazo_campo', coalesce(s->'checklist_modelo', '[]'::jsonb), s->>'chave_negocio',
      s->>'conclusao', s->>'evento_conclusao',
      case when s->'condicao_conclusao' ? 'campo' then jsonb_build_array(s->'condicao_conclusao') else coalesce(s->'condicao_conclusao', '[]'::jsonb) end,
      s->>'para_cada', s->>'prioridade', false);
    v_criadas := v_criadas || (s->>'chave_regra');
  end loop;
  return jsonb_build_object('sistema', v_sis, 'criadas_desligadas', to_jsonb(v_criadas), 'ja_existiam', to_jsonb(v_havia),
                            'sem_quadro', to_jsonb(v_sem_quadro));
end;
$function$
;

-- tarefas_regras_semente(p_sistema text)

CREATE OR REPLACE FUNCTION public.tarefas_regras_semente(p_sistema text DEFAULT NULL::text)
 RETURNS SETOF jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select r.regra
    from jsonb_array_elements($semente$[
    {"regra": 1, "chave_regra": "R-01a", "sistema": "finance", "nome": "R-01 Pagar fornecedor (liberada, até R$ 5.000)", "evento": "conta_pagar.criada", "tipo": "pagar_fornecedor", "titulo_modelo": "Pagar fornecedor {fornecedor} — OC {oc}, parcela {parcela} de {total_parcelas}", "time_id": "financeiro", "quadro": "contas-a-pagar", "responsavel": {"tipo": "papel", "papel": "analista_financeiro"}, "chave_negocio": "compra:{supply_pedido_compra_id}:parcela:{parcela}", "conclusao": "por_evento", "prioridade": "medium", "prazo_campo": "vencimento", "descricao_modelo": "Parcela de R$ {valor_parcela_texto}, vencimento em {vencimento_data}. Aprovar em até 2 horas úteis.", "condicao": {"todos": [{"campo": "liberada", "op": "eq", "valor": true}, {"campo": "valor_alcada", "op": "lte", "valor": 5000}, {"campo": "valor", "op": "gt", "valor": 0}]}, "evento_conclusao": "pagamento.efetuado", "coluna": "Pedidos de pagamento", "antes_de_ligar": "O Finance já tem esta regra ligada ao próprio contexto de pagamento (alçada pela OC e pela soma do dia); lá a semente é pulada."},
    {"regra": 1, "chave_regra": "R-01b", "sistema": "finance", "nome": "R-01 Pagar fornecedor (liberada, acima de R$ 5.000)", "evento": "conta_pagar.criada", "tipo": "pagar_fornecedor", "titulo_modelo": "Pagar fornecedor {fornecedor} — OC {oc}, parcela {parcela} de {total_parcelas}", "time_id": "financeiro", "quadro": "contas-a-pagar", "responsavel": {"tipo": "papel", "papel": "diretora_financeira"}, "chave_negocio": "compra:{supply_pedido_compra_id}:parcela:{parcela}", "conclusao": "por_evento", "prioridade": "medium", "prazo_campo": "vencimento", "descricao_modelo": "Parcela de R$ {valor_parcela_texto}, vencimento em {vencimento_data}. Aprovar em até 2 horas úteis.", "condicao": {"todos": [{"campo": "liberada", "op": "eq", "valor": true}, {"campo": "valor_alcada", "op": "gt", "valor": 5000}, {"campo": "valor", "op": "gt", "valor": 0}]}, "evento_conclusao": "pagamento.efetuado", "coluna": "Pedidos de pagamento", "antes_de_ligar": "O Finance já tem esta regra ligada ao próprio contexto de pagamento (alçada pela OC e pela soma do dia); lá a semente é pulada."},
    {"regra": 1, "chave_regra": "R-01c", "sistema": "finance", "nome": "R-01 Pagar fornecedor (aguardando gatilho, até R$ 5.000)", "evento": "conta_pagar.criada", "tipo": "pagar_fornecedor", "titulo_modelo": "Pagar fornecedor {fornecedor} — OC {oc}, parcela {parcela} de {total_parcelas}", "time_id": "financeiro", "quadro": "contas-a-pagar", "responsavel": {"tipo": "papel", "papel": "analista_financeiro"}, "chave_negocio": "compra:{supply_pedido_compra_id}:parcela:{parcela}", "conclusao": "por_evento", "prioridade": "medium", "prazo_campo": "vencimento", "descricao_modelo": "Parcela de R$ {valor_parcela_texto}, vencimento em {vencimento_data}. Aprovar em até 2 horas úteis.", "condicao": {"todos": [{"campo": "liberada", "op": "eq", "valor": false}, {"campo": "valor_alcada", "op": "lte", "valor": 5000}, {"campo": "valor", "op": "gt", "valor": 0}]}, "evento_conclusao": "pagamento.efetuado", "coluna": "Futuras / aguardando gatilho", "antes_de_ligar": "O Finance já tem esta regra ligada ao próprio contexto de pagamento (alçada pela OC e pela soma do dia); lá a semente é pulada."},
    {"regra": 1, "chave_regra": "R-01d", "sistema": "finance", "nome": "R-01 Pagar fornecedor (aguardando gatilho, acima de R$ 5.000)", "evento": "conta_pagar.criada", "tipo": "pagar_fornecedor", "titulo_modelo": "Pagar fornecedor {fornecedor} — OC {oc}, parcela {parcela} de {total_parcelas}", "time_id": "financeiro", "quadro": "contas-a-pagar", "responsavel": {"tipo": "papel", "papel": "diretora_financeira"}, "chave_negocio": "compra:{supply_pedido_compra_id}:parcela:{parcela}", "conclusao": "por_evento", "prioridade": "medium", "prazo_campo": "vencimento", "descricao_modelo": "Parcela de R$ {valor_parcela_texto}, vencimento em {vencimento_data}. Aprovar em até 2 horas úteis.", "condicao": {"todos": [{"campo": "liberada", "op": "eq", "valor": false}, {"campo": "valor_alcada", "op": "gt", "valor": 5000}, {"campo": "valor", "op": "gt", "valor": 0}]}, "evento_conclusao": "pagamento.efetuado", "coluna": "Futuras / aguardando gatilho", "antes_de_ligar": "O Finance já tem esta regra ligada ao próprio contexto de pagamento (alçada pela OC e pela soma do dia); lá a semente é pulada."},
    {"regra": 2, "chave_regra": "R-02", "sistema": "supply", "nome": "R-02 Enviar comprovante ao fornecedor pelo Zapp", "evento": "pagamento.efetuado", "tipo": "enviar_comprovante", "titulo_modelo": "Enviar comprovante ao fornecedor pelo Zapp (uma vez): compra {compra_numero}", "time_id": "compras", "quadro": "compras", "responsavel": {"tipo": "campo", "campo": "comprador_colaborador_id"}, "chave_negocio": "compra:{supply_pedido_compra_id}:parcela:{parcela_numero}:pagamento:{pagamento_id}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 4, "descricao_modelo": "Parcela {parcela_numero}: enviar o comprovante uma única vez."},
    {"regra": 3, "chave_regra": "R-03", "sistema": "champions", "nome": "R-03 Distribuir lead", "evento": "lead.fila.alterada", "tipo": "distribuir_lead", "titulo_modelo": "Distribuir lead {empresa_nome}", "time_id": "comercial", "quadro": "leads", "responsavel": {"tipo": "papel", "papel": "coordenador_comercial"}, "chave_negocio": "lead:{singu_lead_id}:fila:{volta}", "conclusao": "manual", "prioridade": "high", "sla_horas_uteis": 1, "descricao_modelo": "Cliente que já tem vendedor na carteira do Singu não passa por aqui.", "condicao": {"campo": "situacao", "op": "eq", "valor": "na_fila"}, "evento_conclusao": "lead.fila.alterada", "antes_de_ligar": "Quem publica é o Singu: cadastrar lá o destino Champions para a tarefas-inbox. O lead que volta para a fila abre tarefa nova (volta).", "prazo_campo": "prazo_em", "condicao_conclusao": {"algum": [{"campo": "situacao", "op": "eq", "valor": "entregue"}, {"campo": "situacao", "op": "eq", "valor": "descartado"}]}},
    {"regra": 4, "chave_regra": "R-04", "sistema": "champions", "nome": "R-04 Primeiro contato com o lead", "evento": "lead.atribuido", "tipo": "primeiro_contato", "titulo_modelo": "Primeiro contato com {empresa_nome}", "time_id": "comercial", "quadro": "leads", "responsavel": {"tipo": "campo", "campo": "dp_colaborador_id"}, "chave_negocio": "lead:{singu_lead_id}:atribuicao:{atribuicao_id}", "conclusao": "manual", "prioridade": "high", "sla_horas_uteis": 1, "antes_de_ligar": "Quem publica é o Singu: cadastrar lá o destino Champions para a tarefas-inbox. No repasse aceito, a tarefa de quem passou fecha por um robô do quadro: gatilho evento lead.atribuido, chave lead:{singu_lead_id}:atribuicao:{atribuicao_anterior_id}, mover para a coluna de concluídas com resultado preenchido (sem ele a tarefa não fecha).", "prazo_campo": "prazo_em", "evento_conclusao": "lead.fila.alterada", "condicao_conclusao": {"campo": "situacao", "op": "eq", "valor": "na_fila"}},
    {"regra": 5, "chave_regra": "R-05", "sistema": "design", "nome": "R-05 Criar layout", "evento": "layout.solicitado", "tipo": "criar_layout", "titulo_modelo": "Criar layout: {produto_nome} (orçamento {orcamento_numero})", "time_id": "criacao", "quadro": "criacao", "responsavel": {"tipo": "papel", "papel": "coordenador_criacao"}, "chave_negocio": "layout:{layout_id}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 8, "descricao_modelo": "A coordenação de criação distribui ao designer. {instrucoes}", "evento_conclusao": "layout.entregue", "antes_de_ligar": "Fecha com layout.entregue, que sai do próprio Design: destino para a tarefas-inbox dele mesmo."},
    {"regra": 6, "chave_regra": "R-06a", "sistema": "design", "nome": "R-06a Revisar layout", "evento": "layout.entregue", "tipo": "revisar_layout", "titulo_modelo": "Revisar layout: {produto_nome} (orçamento {orcamento_numero})", "time_id": "criacao", "quadro": "criacao", "responsavel": {"tipo": "papel", "papel": "coordenador_criacao"}, "chave_negocio": "layout:{layout_id}:v{ciclo}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 2, "condicao": {"campo": "situacao", "op": "eq", "valor": "aguardando_revisao"}, "evento_conclusao": "layout.entregue", "condicao_conclusao": {"campo": "situacao", "op": "eq", "valor": "revisado"}, "antes_de_ligar": "O próprio Design publica layout.entregue: cadastrar um destino para a tarefas-inbox dele mesmo."},
    {"regra": 6, "chave_regra": "R-06b", "sistema": "champions", "nome": "R-06b Conferir layout e enviar ao cliente", "evento": "layout.entregue", "tipo": "enviar_layout", "titulo_modelo": "Conferir layout e enviar ao cliente: {produto_nome} (orçamento {orcamento_numero})", "time_id": "comercial", "quadro": "orcamentos", "responsavel": {"tipo": "campo", "campo": "dp_colaborador_id"}, "chave_negocio": "layout:{layout_id}:v{ciclo}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 4, "condicao": {"campo": "situacao", "op": "eq", "valor": "revisado"}},
    {"regra": 7, "chave_regra": "R-07", "sistema": "champions", "nome": "R-07 Aprovar desconto", "evento": "excecao_comercial.solicitada", "tipo": "aprovar_desconto", "titulo_modelo": "Aprovar desconto: orçamento {orcamento_numero}", "time_id": "comercial", "quadro": "orcamentos", "responsavel": {"tipo": "papel", "papel": "coordenador_comercial"}, "chave_negocio": "excecao:{gifts_excecao_id}", "conclusao": "no_dono", "prioridade": "high", "sla_horas_uteis": 2, "descricao_modelo": "Desconto pedido: {percentual_solicitado}%. A decisão é na tela de exceções do Champions.", "condicao": {"campo": "tipo", "op": "eq", "valor": "desconto"}, "evento_conclusao": "excecao_comercial.decidida", "antes_de_ligar": "A decisão sai do próprio Champions: destino para a tarefas-inbox dele mesmo, senão a tarefa só fecha à mão."},
    {"regra": 8, "chave_regra": "R-08", "sistema": "champions", "nome": "R-08 Follow-up do orçamento", "evento": "orcamento.enviado", "tipo": "followup_orcamento", "titulo_modelo": "Follow-up do orçamento {numero}", "time_id": "comercial", "quadro": "orcamentos", "responsavel": {"tipo": "campo", "campo": "dp_colaborador_id"}, "chave_negocio": "orcamento:{gifts_orcamento_id}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 4, "descricao_modelo": "Só para orçamento sem cadência escolhida. O motor de cadência cuida de 24 h, 48 h, 5º e 7º dia.", "condicao": {"campo": "champions_cadencia_id", "op": "vazio"}, "antes_de_ligar": "Só ligar se a cadência padrão automática não estiver no ar: as duas juntas cobram o vendedor em dobro."},
    {"regra": 9, "chave_regra": "R-09", "sistema": "finance", "nome": "R-09 Analisar crédito", "evento": "credito.solicitado", "tipo": "analisar_credito", "titulo_modelo": "Analisar crédito: {razao_social} (pedido {pedido_numero})", "time_id": "financeiro", "quadro": "contas-a-receber", "responsavel": {"tipo": "papel", "papel": "analista_credito"}, "chave_negocio": "credito:{champions_credito_id}", "conclusao": "no_dono", "prioridade": "high", "sla_horas_uteis": 2, "descricao_modelo": "Definir limite, sinal e modo fiscal. A decisão é na tela Análise de crédito.", "evento_conclusao": "credito.decidido", "antes_de_ligar": "Crédito ainda sai do Champions por porta própria: passar para o kit antes. A decisão sai do próprio Finance: destino para a tarefas-inbox dele mesmo, para fechar sozinha."},
    {"regra": 10, "chave_regra": "R-10", "sistema": "champions", "nome": "R-10 Negociar pagamento antecipado", "evento": "credito.decidido", "tipo": "negociar_antecipado", "titulo_modelo": "Crédito reprovado: negociar pagamento antecipado (pedido {pedido_numero})", "time_id": "comercial", "quadro": "pedidos", "responsavel": {"tipo": "campo", "campo": "dp_colaborador_id"}, "chave_negocio": "credito:{champions_credito_id}", "conclusao": "manual", "prioridade": "high", "sla_horas_uteis": 4, "condicao": {"campo": "decisao", "op": "eq", "valor": "reprovado"}},
    {"regra": 11, "chave_regra": "R-11", "sistema": "champions", "nome": "R-11 Formalizar pedido por e-mail", "evento": "credito.decidido", "tipo": "formalizar_pedido", "titulo_modelo": "Formalizar pedido {pedido_numero} por e-mail corporativo", "time_id": "comercial", "quadro": "pedidos", "responsavel": {"tipo": "campo", "campo": "dp_colaborador_id"}, "chave_negocio": "pedido:{champions_pedido_id}", "conclusao": "manual", "prioridade": "high", "prazo_dias_uteis": 0, "descricao_modelo": "WhatsApp não formaliza. Sem o e-mail de aprovação do cliente não há venda.", "condicao": {"campo": "decisao", "op": "eq", "valor": "aprovado"}, "evento_conclusao": "pedido.formalizado", "antes_de_ligar": "pedido.formalizado sai do próprio Champions: destino para a tarefas-inbox dele mesmo, para fechar sozinha."},
    {"regra": 12, "chave_regra": "R-12", "sistema": "champions", "nome": "R-12 Completar dados do pedido", "evento": "pedido.dados_incompletos", "tipo": "completar_cadastro", "titulo_modelo": "Completar dados de faturamento e entrega: pedido {pedido_numero}", "time_id": "comercial", "quadro": "pedidos", "responsavel": {"tipo": "campo", "campo": "dp_colaborador_id"}, "chave_negocio": "pedido:{champions_pedido_id}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 4, "descricao_modelo": "Falta: {faltas}.", "evento_conclusao": "pedido.formalizado", "antes_de_ligar": "O próprio Champions publica os dois avisos: destino para a tarefas-inbox dele mesmo."},
    {"regra": 13, "chave_regra": "R-13", "sistema": "finance", "nome": "R-13 Emitir boleto e cobrar o sinal", "evento": "pedido.formalizado", "tipo": "emitir_boleto_sinal", "titulo_modelo": "Emitir boleto e cobrar o sinal: pedido {numero}", "time_id": "financeiro", "quadro": "contas-a-receber", "responsavel": {"tipo": "fila"}, "chave_negocio": "pedido:{champions_pedido_id}", "conclusao": "manual", "prioridade": "medium", "prazo_dias_uteis": 1, "descricao_modelo": "Lançar os títulos a receber. A produção só começa com o sinal pago.", "condicao": {"algum": [{"campo": "valor_total", "op": "vazio"}, {"campo": "valor_total", "op": "gt", "valor": 0}]}},
    {"regra": 14, "chave_regra": "R-14", "sistema": "loggi", "nome": "R-14 Definir data-limite de despacho", "evento": "pedido.formalizado", "tipo": "definir_data_despacho", "titulo_modelo": "Definir data-limite de despacho: pedido {numero}", "time_id": "logistica", "quadro": "logistica", "responsavel": {"tipo": "fila"}, "chave_negocio": "pedido:{champions_pedido_id}", "conclusao": "manual", "prioridade": "medium", "prazo_dias_uteis": 1, "descricao_modelo": "Sugerida: {prazo.despacho_limite_sugerido}. Prometido ao cliente: {prazo.entrega_prometida_ate}.", "evento_conclusao": "despacho.data_confirmada", "antes_de_ligar": "Regras do pedido para a Logística ainda esperam o dono (PERGUNTAS-AO-DONO, item 1). Fecha com despacho.data_confirmada, que sai do próprio Loggi: destino para a tarefas-inbox dele mesmo."},
    {"regra": 32, "chave_regra": "R-32", "sistema": "loggi", "nome": "R-32 Planejar o frete", "evento": "pedido.formalizado", "tipo": "planejar_frete", "titulo_modelo": "Planejar o frete: pedido {numero}", "time_id": "logistica", "quadro": "logistica", "responsavel": {"tipo": "fila"}, "chave_negocio": "pedido:{champions_pedido_id}", "conclusao": "manual", "prioridade": "medium", "prazo_dias_uteis": 1, "descricao_modelo": "Despacho sugerido: {prazo.despacho_limite_sugerido}. Prometido ao cliente: {prazo.entrega_prometida_ate}. Quando ficar pronto, a R-27a avisa de novo, para programar a expedição.", "antes_de_ligar": "Regra do dono de 27/12/2026, fora do manual. O prazo de 1 dia útil é proposta: o dono só pediu a tarefa."},
    {"regra": 15, "chave_regra": "R-15", "sistema": "design", "nome": "R-15 Fechar O.S.", "evento": "os.aberta", "tipo": "fechar_os", "titulo_modelo": "Fechar O.S.: {item_nome} (pedido {pedido_numero})", "time_id": "arte_final", "quadro": "ordens-de-servico", "responsavel": {"tipo": "papel", "papel": "coordenador_arte_final"}, "chave_negocio": "pedido:{champions_pedido_id}:item:{champions_item_id}", "conclusao": "manual", "prioridade": "medium", "prazo_dias_uteis": 0, "descricao_modelo": "Fabricado personalizado: fechar antes da compra.", "evento_conclusao": "os.fechada", "antes_de_ligar": "O próprio Design publica os.fechada: destino para a tarefas-inbox dele mesmo, para fechar sozinha."},
    {"regra": 16, "chave_regra": "R-16", "sistema": "supply", "nome": "R-16 Cotar e comprar item do pedido", "evento": "pedido.formalizado", "tipo": "cotar_comprar", "titulo_modelo": "Cotar e comprar {item.nome} (pedido {numero})", "time_id": "compras", "quadro": "compras", "responsavel": {"tipo": "fila"}, "chave_negocio": "pedido:{champions_pedido_id}:item:{item.champions_item_id}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 8, "descricao_modelo": "Quantidade vendida: {item.quantidade}. Comprar 2% a mais (3% em vidro e porcelana). Fabricado espera a O.S. fechada (R-17).", "condicao": {"campo": "item.fornecimento", "op": "neq", "valor": "fabricado"}, "para_cada": "itens", "antes_de_ligar": "O Supply tem a R-16 antiga ligada a pedido.criado: desligar aquela ao ligar esta, senão o item é cotado duas vezes."},
    {"regra": 17, "chave_regra": "R-17", "sistema": "supply", "nome": "R-17 Liberar compra do fabricado", "evento": "os.fechada", "tipo": "liberar_compra_fabricado", "titulo_modelo": "Liberar compra do fabricado (pedido {pedido_numero})", "time_id": "compras", "quadro": "compras", "responsavel": {"tipo": "fila"}, "chave_negocio": "os:{design_os_id}", "conclusao": "manual", "prioridade": "medium", "prazo_dias_uteis": 0, "condicao": {"algum": [{"campo": "execucao", "op": "vazio"}, {"campo": "execucao", "op": "eq", "valor": "externa"}]}},
    {"regra": 18, "chave_regra": "R-18", "sistema": "fast", "nome": "R-18 Aceitar ou devolver O.S.", "evento": "os.fechada", "tipo": "aceitar_os", "titulo_modelo": "Aceitar ou devolver a O.S. do pedido {pedido_numero}", "time_id": "gravacao", "quadro": "gravacao", "responsavel": {"tipo": "papel", "papel": "coordenador_gravacao"}, "chave_negocio": "os:{design_os_id}", "conclusao": "no_dono", "prioridade": "medium", "sla_horas_uteis": 4, "descricao_modelo": "O.S. sem arte, cores ou quantidade volta ao Design.", "condicao": {"algum": [{"campo": "execucao", "op": "vazio"}, {"campo": "execucao", "op": "eq", "valor": "interna"}]}},
    {"regra": 19, "chave_regra": "R-19a", "sistema": "champions", "nome": "R-19a Aprovar primeira peça", "evento": "primeira_peca.registrada", "tipo": "aprovar_primeira_peca", "titulo_modelo": "Aprovar primeira peça: {item_nome} (pedido {pedido_numero})", "time_id": "comercial", "quadro": "pedidos", "responsavel": {"tipo": "campo", "campo": "dp_colaborador_id"}, "chave_negocio": "primeira_peca:{primeira_peca_id}", "conclusao": "manual", "prioridade": "high", "sla_horas_uteis": 4, "evento_conclusao": "primeira_peca.decidida", "condicao_conclusao": {"campo": "aprovador", "op": "eq", "valor": "vendedor"}, "antes_de_ligar": "A decisão do vendedor sai do próprio Champions: destino para a tarefas-inbox dele mesmo, para fechar sozinha."},
    {"regra": 19, "chave_regra": "R-19b", "sistema": "design", "nome": "R-19b Aprovar primeira peça", "evento": "primeira_peca.registrada", "tipo": "aprovar_primeira_peca", "titulo_modelo": "Aprovar primeira peça: {item_nome} (pedido {pedido_numero})", "time_id": "criacao", "quadro": "criacao", "responsavel": {"tipo": "papel", "papel": "coordenador_criacao"}, "chave_negocio": "primeira_peca:{primeira_peca_id}", "conclusao": "manual", "prioridade": "high", "sla_horas_uteis": 4, "evento_conclusao": "primeira_peca.decidida", "condicao_conclusao": {"campo": "aprovador", "op": "eq", "valor": "design"}, "antes_de_ligar": "A decisão da criação sai do próprio Design: destino para a tarefas-inbox dele mesmo, para fechar sozinha."},
    {"regra": 19, "chave_regra": "R-19c", "sistema": "champions", "nome": "R-19c Colher aprovação do cliente na primeira peça", "evento": "primeira_peca.registrada", "tipo": "aprovar_primeira_peca_cliente", "titulo_modelo": "Enviar a primeira peça ao cliente e colher a aprovação: {item_nome} (pedido {pedido_numero})", "time_id": "comercial", "quadro": "pedidos", "responsavel": {"tipo": "campo", "campo": "dp_colaborador_id"}, "chave_negocio": "primeira_peca:{primeira_peca_id}", "conclusao": "manual", "prioridade": "high", "sla_horas_uteis": 4, "condicao": {"campo": "exige_cliente", "op": "eq", "valor": true}, "evento_conclusao": "primeira_peca.decidida", "condicao_conclusao": {"campo": "aprovador", "op": "eq", "valor": "cliente"}, "antes_de_ligar": "A resposta do cliente é registrada no próprio Champions: destino para a tarefas-inbox dele mesmo, para fechar sozinha."},
    {"regra": 20, "chave_regra": "R-20", "sistema": "loggi", "nome": "R-20 Planejar coleta", "evento": "compra.coleta_autorizada", "tipo": "planejar_coleta", "titulo_modelo": "Planejar coleta da compra {compra_numero}", "time_id": "logistica", "quadro": "logistica", "responsavel": {"tipo": "fila"}, "chave_negocio": "compra:{supply_pedido_compra_id}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 4, "descricao_modelo": "Volumes: {volumes}. Peso: {peso_kg} kg. Disponível a partir de {disponivel_a_partir_de}."},
    {"regra": 21, "chave_regra": "R-21", "sistema": "estoki", "nome": "R-21 Receber e conferir volumes", "evento": "coleta.realizada", "tipo": "recebimento", "titulo_modelo": "Receber e conferir os volumes da compra {compra_numero}", "time_id": "estoque", "quadro": "recebimento", "responsavel": {"tipo": "fila"}, "chave_negocio": "compra:{supply_pedido_compra_id}:coleta:{loggi_coleta_id}", "conclusao": "manual", "prioridade": "high", "sla_horas_uteis": 4, "checklist_modelo": [{"item": "Aceitar a remessa em até 15 minutos da chegada", "obrigatorio": true}, {"item": "Contar volumes e quantidades", "obrigatorio": true}, {"item": "Registrar divergência com foto, se houver", "obrigatorio": false}]},
    {"regra": 22, "chave_regra": "R-22", "sistema": "supply", "nome": "R-22 Comunicar OCF ao fornecedor", "evento": "ocorrencia.aberta", "tipo": "reclamar_fornecedor", "titulo_modelo": "Comunicar OCF ao fornecedor: compra {compra_numero}", "time_id": "compras", "quadro": "compras", "responsavel": {"tipo": "campo", "campo": "comprador_colaborador_id"}, "chave_negocio": "ocorrencia:{ocorrencia_id}", "conclusao": "manual", "prioridade": "high", "sla_horas_uteis": 4, "descricao_modelo": "Motivo: {motivo}. Quantidade divergente: {quantidade_divergente}{quantidade_desconhecida_motivo}."},
    {"regra": 23, "chave_regra": "R-23", "sistema": "estoki", "nome": "R-23 Triar e fazer o controle de qualidade", "evento": "recebimento.conferido", "tipo": "triagem", "titulo_modelo": "Triar a compra {compra_numero}", "time_id": "estoque", "quadro": "triagem", "responsavel": {"tipo": "fila"}, "chave_negocio": "recebimento:{estoki_recebimento_id}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 8, "antes_de_ligar": "O próprio Estoki publica recebimento.conferido: destino para a tarefas-inbox dele mesmo."},
    {"regra": 25, "chave_regra": "R-25", "sistema": "fast", "nome": "R-25 Agendar gravação", "evento": "triagem.ok", "tipo": "agendar_gravacao", "titulo_modelo": "Agendar gravação (máquina e horário): {item_nome} (pedido {pedido_numero})", "time_id": "gravacao", "quadro": "gravacao", "responsavel": {"tipo": "papel", "papel": "coordenador_gravacao"}, "chave_negocio": "pedido:{champions_pedido_id}:item:{champions_item_id}", "conclusao": "manual", "prioridade": "medium", "prazo_dias_uteis": 1},
    {"regra": 26, "chave_regra": "R-26", "sistema": "fast", "nome": "R-26 Manusear, embalar e montar kit", "evento": "gravacao.concluida", "tipo": "manusear", "titulo_modelo": "Manusear, embalar e montar kit: {item_nome} (pedido {pedido_numero})", "time_id": "manuseio", "quadro": "manuseio", "responsavel": {"tipo": "fila"}, "chave_negocio": "ordem:{fast_ordem_id}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 8, "evento_conclusao": "manuseio.concluido", "checklist_modelo": [{"item": "Conferir quantidade e gravação", "obrigatorio": true}, {"item": "Embalar conforme o pedido", "obrigatorio": true}, {"item": "Identificar as caixas", "obrigatorio": true}], "antes_de_ligar": "O próprio Fast publica os dois avisos: destino para a tarefas-inbox dele mesmo."},
    {"regra": 27, "chave_regra": "R-27a", "sistema": "loggi", "nome": "R-27a Programar a expedição", "evento": "manuseio.concluido", "tipo": "programar_expedicao", "titulo_modelo": "Programar a expedição (frete, coleta e romaneio): pedido {pedido_numero}", "time_id": "logistica", "quadro": "logistica", "responsavel": {"tipo": "fila"}, "chave_negocio": "pedido:{champions_pedido_id}", "conclusao": "manual", "prioridade": "medium", "prazo_horas_corridas": 24, "antes_de_ligar": "O Loggi ainda não é destino de manuseio.concluido no registro do Fast: cadastrar o destino."},
    {"regra": 27, "chave_regra": "R-27b", "sistema": "estoki", "nome": "R-27b Conferir pedido completo e separar volumes", "evento": "manuseio.concluido", "tipo": "conferir_expedicao", "titulo_modelo": "Conferir pedido completo e separar volumes: pedido {pedido_numero}", "time_id": "estoque", "quadro": "expedicao", "responsavel": {"tipo": "fila"}, "chave_negocio": "pedido:{champions_pedido_id}", "conclusao": "manual", "prioridade": "medium", "prazo_horas_corridas": 24, "evento_conclusao": "pedido.completo", "antes_de_ligar": "Fecha com pedido.completo, que sai do próprio Estoki: destino para a tarefas-inbox dele mesmo."},
    {"regra": 28, "chave_regra": "R-28", "sistema": "finance", "nome": "R-28 Faturar e emitir NF", "evento": "pedido.completo", "tipo": "faturar_nf", "titulo_modelo": "Faturar e emitir NF: pedido {pedido_numero}", "time_id": "financeiro", "quadro": "faturamento", "responsavel": {"tipo": "fila"}, "chave_negocio": "pedido:{champions_pedido_id}:remessa:{remessa_id}", "conclusao": "por_evento", "prioridade": "high", "prazo_dias_uteis": 0, "descricao_modelo": "Sem nota autorizada a expedição não sai.", "evento_conclusao": "nf.autorizada", "antes_de_ligar": "Só fecha com nf.autorizada levando a mesma remessa_id, e ninguém fecha à mão: ligar depois de o Finance publicar a nota para a própria tarefas-inbox."},
    {"regra": 29, "chave_regra": "R-29a", "sistema": "estoki", "nome": "R-29a Despachar pedido", "evento": "nf.autorizada", "tipo": "despachar", "titulo_modelo": "Despachar pedido {pedido_numero} (NF {numero})", "time_id": "estoque", "quadro": "expedicao", "responsavel": {"tipo": "fila"}, "chave_negocio": "nf:{finance_nf_id}", "conclusao": "manual", "prioridade": "high", "prazo_campo": "despacho_limite", "prazo_horas_corridas": 24, "descricao_modelo": "Prazo: data-limite de despacho; sem ela, 24 horas."},
    {"regra": 29, "chave_regra": "R-29b", "sistema": "loggi", "nome": "R-29b Contratar e acompanhar transporte", "evento": "nf.autorizada", "tipo": "contratar_transporte", "titulo_modelo": "Contratar e acompanhar o transporte: pedido {pedido_numero} (NF {numero})", "time_id": "logistica", "quadro": "logistica", "responsavel": {"tipo": "fila"}, "chave_negocio": "nf:{finance_nf_id}", "conclusao": "manual", "prioridade": "high", "prazo_campo": "despacho_limite", "prazo_horas_corridas": 24, "descricao_modelo": "Prazo: data-limite de despacho; sem ela, 24 horas."},
    {"regra": 30, "chave_regra": "R-30a", "sistema": "champions", "nome": "R-30a Pós-venda", "evento": "pedido.entregue", "tipo": "pos_venda", "titulo_modelo": "Pós-venda: confirmar a entrega e pedir a avaliação (pedido {pedido_numero})", "time_id": "comercial", "quadro": "pedidos", "responsavel": {"tipo": "carteira"}, "chave_negocio": "pedido:{champions_pedido_id}:remessa:{remessa_id}", "conclusao": "manual", "prioridade": "medium", "sla_horas_uteis": 3, "descricao_modelo": "Vale para qualquer entrega: pedido, amostra ou parcial.", "antes_de_ligar": "Vendedor vem da carteira do Singu: ligar singu.carteira.transferida antes, senão cai na fila."},
    {"regra": 30, "chave_regra": "R-30b", "sistema": "finance", "nome": "R-30b Enviar NF de venda e boleto", "evento": "pedido.entregue", "tipo": "enviar_nf_boleto", "titulo_modelo": "Enviar NF de venda e boleto: pedido {pedido_numero}", "time_id": "financeiro", "quadro": "faturamento", "responsavel": {"tipo": "fila"}, "chave_negocio": "pedido:{champions_pedido_id}:remessa:{remessa_id}", "conclusao": "manual", "prioridade": "medium", "prazo_dias_uteis": 1},
    {"regra": 31, "chave_regra": "R-31", "sistema": "finance", "nome": "R-31 Cobrar boleto", "evento": "aviso.financeiro.boleto", "tipo": "cobrar_boleto", "titulo_modelo": "Cobrar boleto {numero}: {cliente_nome}", "time_id": "financeiro", "quadro": "contas-a-receber", "responsavel": {"tipo": "fila"}, "chave_negocio": "titulo:{finance_titulo_id}", "conclusao": "manual", "prioridade": "medium", "prazo_campo": "vencimento", "evento_conclusao": "titulo.pago", "condicao_conclusao": {"campo": "quitado", "op": "eq", "valor": true}, "antes_de_ligar": "O próprio Finance publica os dois avisos: destino para a tarefas-inbox dele mesmo."}
  ]$semente$::jsonb) with ordinality as r(regra, ord)
   where p_sistema is null or r.regra->>'sistema' = lower(btrim(p_sistema))
   order by r.ord;
$function$
;

-- tarefas_reprocessar_erros(p_limite integer, p_agora timestamp with time zone)

CREATE OR REPLACE FUNCTION public.tarefas_reprocessar_erros(p_limite integer DEFAULT 50, p_agora timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  i record;
  v_n int := 0;
begin
  for i in select e.evento_id from public.tarefa_inbox_erros e
            where e.resolvido_em is null and e.tentativas < 12
            group by e.evento_id having min(e.proxima_em) <= p_agora
            order by min(e.proxima_em) limit p_limite loop
    begin
      perform public.tarefas_processar_evento(i.evento_id, x.tipo, x.origem, x.dados)
         from public.tarefa_inbox x where x.evento_id = i.evento_id;
      v_n := v_n + 1;
    exception when others then
      update public.tarefa_inbox_erros
         set erro = left(sqlerrm, 2000), tentativas = tentativas + 1, proxima_em = now() + interval '6 hours'
       where evento_id = i.evento_id and resolvido_em is null;
    end;
  end loop;
  begin
    perform public.tarefas_avisar_parados(p_limite);
  exception when others then
    raise warning 'tarefas_avisar_parados: %', sqlerrm;  -- não segura o que acabou de ser refeito
  end;
  return v_n;
end;
$function$
;

-- tarefas_resolver_responsavel(p_resp jsonb, p_dados jsonb, p_time_id text, p_quadro_id uuid, p_base uuid)

CREATE OR REPLACE FUNCTION public.tarefas_resolver_responsavel(p_resp jsonb, p_dados jsonb, p_time_id text, p_quadro_id uuid DEFAULT NULL::uuid, p_base uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_tipo    text := coalesce(p_resp->>'tipo', 'fila');
  v_id      uuid;
  v_membros uuid[];
  v_dep     text;
  v_papel   text;
  v_base    uuid;
  v_empresa text;
  v_dist    text;
begin
  if v_tipo = 'fixo' then
    return jsonb_build_object('colaborador_id', nullif(p_resp->>'colaborador_id', '')::uuid, 'origem', 'fixo');
  elsif v_tipo = 'campo' then
    return jsonb_build_object('colaborador_id',
      nullif(public.tarefas_valor(p_dados, p_resp->>'campo') #>> '{}', '')::uuid, 'origem', 'campo');

  elsif v_tipo = 'papel' then
    v_papel := nullif(btrim(p_resp->>'papel'), '');
    v_dep := case when coalesce((p_resp->>'do_time')::boolean, false) then p_time_id
                  else nullif(p_resp->>'departamento_id', '') end;
    v_membros := public.tarefas_ocupantes(v_papel, v_dep, nullif(p_resp->>'sistema', ''));
    if v_papel is null or cardinality(v_membros) = 0 then
      return jsonb_strip_nulls(jsonb_build_object('colaborador_id', null, 'origem', 'fila', 'motivo', 'papel_vago',
        'papel_vago', v_papel, 'escopo', coalesce(v_dep, '*'), 'sistema_papel', nullif(p_resp->>'sistema', '')));
    end if;
    v_id := case when cardinality(v_membros) = 1 then v_membros[1]
                 else public.tarefas_rodizio_escolher('papel:' || v_papel || ':' || coalesce(v_dep, '*'),
                                                       v_membros, p_resp->>'criterio', p_quadro_id, p_time_id) end;
    return jsonb_build_object('colaborador_id', v_id, 'origem', 'papel');

  elsif v_tipo = 'chefe_imediato' then
    v_base := coalesce(case when p_resp ? 'campo'
                            then nullif(public.tarefas_valor(p_dados, p_resp->>'campo') #>> '{}', '')::uuid end,
                       p_base);
    select u.chefe_id into v_id from public.acesso_usuario u
     where coalesce(u.dp_colaborador_id, u.colaborador_id) = v_base;
    if v_id is null or not public.tarefas_disponivel(v_id) then
      return jsonb_build_object('colaborador_id', null, 'origem', 'fila', 'motivo', 'sem_chefe');
    end if;
    return jsonb_build_object('colaborador_id', v_id, 'origem', 'chefe_imediato');

  elsif v_tipo = 'rodizio' then
    v_dep := coalesce(nullif(p_resp->>'time_id', ''), p_time_id);
    v_papel := nullif(btrim(p_resp->>'papel'), '');
    if v_dep is null then
      return jsonb_build_object('colaborador_id', null, 'origem', 'fila', 'motivo', 'rodizio_sem_time');
    end if;
    v_id := public.tarefas_rodizio_escolher('time:' || v_dep || coalesce(':' || v_papel, ''),
                                            public.tarefas_ocupantes(v_papel, v_dep, null),
                                            p_resp->>'criterio', p_quadro_id, v_dep);
    if v_id is null then
      return jsonb_build_object('colaborador_id', null, 'origem', 'fila', 'motivo', 'time_sem_membro');
    end if;
    return jsonb_build_object('colaborador_id', v_id, 'origem', 'rodizio');

  elsif v_tipo = 'carteira' then
    v_empresa := nullif(public.tarefas_valor(p_dados, coalesce(nullif(p_resp->>'campo_empresa', ''), 'singu_empresa_id')) #>> '{}', '');
    select k.vendedor_colaborador_id into v_id from public.tarefa_carteira k where k.singu_empresa_id = v_empresa;
    if v_id is null then
      return jsonb_build_object('colaborador_id', null, 'origem', 'fila', 'motivo', 'empresa_sem_dono');
    end if;
    if not public.tarefas_disponivel(v_id) then
      return jsonb_build_object('colaborador_id', null, 'origem', 'fila', 'motivo', 'vendedor_indisponivel');
    end if;
    return jsonb_build_object('colaborador_id', v_id, 'origem', 'carteira');

  elsif v_tipo = 'fila' then
    select q.distribuicao into v_dist from public.tarefa_quadros q where q.id = p_quadro_id;
    if v_dist in ('rodizio', 'menor_carga') then
      return public.tarefas_resolver_responsavel(
        jsonb_build_object('tipo', 'rodizio', 'criterio', case when v_dist = 'menor_carga' then 'menor_carga' else 'vez' end),
        p_dados, p_time_id, p_quadro_id, p_base);
    end if;
    return jsonb_build_object('colaborador_id', null, 'origem', 'fila');
  end if;
  return jsonb_build_object('colaborador_id', null, 'origem', 'fila', 'motivo', 'tipo_desconhecido');
end;
$function$
;

-- tarefas_responsavel_valido(p_resp jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_responsavel_valido(p_resp jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select jsonb_typeof(p_resp) = 'object'
     and case coalesce(p_resp->>'tipo', '')
           when 'fila' then true
           when 'fixo' then coalesce(p_resp->>'colaborador_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           when 'campo' then length(btrim(coalesce(p_resp->>'campo', ''))) > 0
           when 'papel' then length(btrim(coalesce(p_resp->>'papel', ''))) > 0
           when 'chefe_imediato' then true
           when 'rodizio' then true
           when 'carteira' then true
           else false
         end
     and coalesce(p_resp->>'criterio', 'vez') in ('vez', 'menor_carga')
$function$
;

-- tarefas_robo_acao(p_exec tarefa_robo_execucoes, p_robo tarefa_robos, p_ordem integer, a jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_robo_acao(p_exec tarefa_robo_execucoes, p_robo tarefa_robos, p_ordem integer, a jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  t public.tarefas%rowtype;
  c public.tarefa_colunas%rowtype;
  m public.tarefa_modelos_aviso%rowtype;
  v_hint text;
  v_quem jsonb;
  v_dest uuid;
  v_chave text := 'robo:' || p_exec.id || ':' || p_ordem;
  v_sis text;
  v_id text;                          -- eventos_publicar devolve TEXT (id ou 'sem_destino_ativo')
  v_base jsonb;
begin
  select * into t from public.tarefas where id = p_exec.tarefa_id for update;
  v_base := to_jsonb(t);

  if a->>'acao' = 'mover' then
    select * into c from public.tarefa_colunas where id = (a->>'coluna_id')::uuid and ativo;
    if not found then
      raise exception 'coluna % não existe ou está desligada', a->>'coluna_id' using errcode = 'P0001', hint = 'robo_coluna_inexistente';
    end if;
    if t.coluna_id = c.id then
      return jsonb_build_object('coluna_id', c.id, 'ja_estava', true);
    end if;
    begin
      update public.tarefas
         set coluna_id = c.id, status = c.status, quadro_id = coalesce(quadro_id, c.quadro_id),
             motivo_espera = case when c.status = 'waiting'
                                  then coalesce(nullif(btrim(motivo_espera), ''), 'Movida pelo robô ' || p_robo.nome) end,
             resultado = case when c.status = 'done' then coalesce(nullif(btrim(resultado), ''), a->>'resultado') else resultado end
       where id = t.id;
      return jsonb_build_object('coluna_id', c.id, 'status_tarefa', c.status);
    exception when sqlstate 'P0001' then
      get stacked diagnostics v_hint = pg_exception_hint;
      if v_hint is distinct from 'coluna_cheia' then
        raise;
      end if;
      -- Coluna cheia: o cartão não some nem trava o robô; fica bloqueado esperando vaga.
      update public.tarefas
         set coluna_id = null, status = 'waiting', motivo_espera = 'Bloqueado: coluna cheia', coluna_retida_id = c.id
       where id = t.id;
      return jsonb_build_object('bloqueado', 'coluna_cheia', 'coluna_retida_id', c.id);
    end;

  elsif a->>'acao' = 'avisar' then
    select * into m from public.tarefa_modelos_aviso where id = (a->>'modelo_id')::uuid;
    if not found or not m.ativo or m.aprovado_em is null then
      raise exception 'modelo de aviso % não aprovado', a->>'modelo_id' using errcode = 'P0001', hint = 'modelo_nao_aprovado';
    end if;
    v_dest := case coalesce(a->>'para', 'responsavel') when 'criador' then t.criado_por_id else t.responsavel_id end;
    if v_dest is null then
      return jsonb_build_object('status', 'pulado', 'motivo', 'sem_destinatario');
    end if;
    if to_regprocedure('public.eventos_publicar(text,text,jsonb,jsonb,text,integer)') is null then
      raise exception 'kit de eventos ausente: aviso não sai' using errcode = 'P0001', hint = 'sem_kit_eventos';
    end if;
    v_id := public.eventos_publicar('tarefa.aviso', t.sistema,
      jsonb_strip_nulls(jsonb_build_object(
        'sistema_dono', t.sistema, 'titulo', t.titulo, 'modelo_id', m.id, 'modelo_nome', m.nome, 'canal', m.canal,
        'texto', public.tarefas_preencher_modelo(m.texto, v_base), 'robo_id', p_robo.id, 'robo_nome', p_robo.nome)),
      jsonb_build_object('tarefa_dono_id', t.id, 'dp_colaborador_id', v_dest), v_chave, 1);
    return jsonb_strip_nulls(jsonb_build_object('status', public.tarefas_status_publicacao(v_id),
                                                'outbox_id', case when v_id = 'sem_destino_ativo' then null else v_id end,
                                                'para', v_dest, 'canal', m.canal));

  elsif a->>'acao' = 'atribuir' then
    -- Trava K2: o vendedor da carteira só muda pelo Singu (singu.carteira.transferida).
    if t.responsavel_origem = 'carteira' then
      return jsonb_build_object('status', 'pulado', 'motivo', 'carteira_trava_k2');
    end if;
    v_quem := public.tarefas_resolver_responsavel(a->'responsavel', v_base, t.time_id, t.quadro_id);
    update public.tarefas set responsavel_id = nullif(v_quem->>'colaborador_id', '')::uuid,
                              responsavel_origem = v_quem->>'origem'
     where id = t.id;
    if v_quem ? 'papel_vago' then
      v_quem := v_quem || jsonb_build_object('vaga_tarefa_id', public.tarefas_abrir_papel_vago(
        v_quem->>'papel_vago', v_quem->>'escopo', v_quem->>'sistema_papel', t.sistema, t.time_id, p_exec.id));
    end if;
    return v_quem;

  elsif a->>'acao' = 'comentar' then
    insert into public.tarefa_comentarios (tarefa_id, autor_id, autor_tipo, robo_id, texto)
    values (t.id, null, 'robo', p_robo.id, public.tarefas_preencher_modelo(a->>'texto', v_base))
    returning id into v_id;
    return jsonb_build_object('comentario_id', v_id);

  elsif a->>'acao' = 'cancelar' then
    if t.status = 'cancelled' then
      return jsonb_build_object('ja_estava', true);
    end if;
    update public.tarefas set status = 'cancelled', motivo_cancelamento = a->>'motivo' where id = t.id;
    return jsonb_build_object('motivo', a->>'motivo');

  elsif a->>'acao' = 'criar_tarefa' then
    v_sis := coalesce(nullif(btrim(a->>'sistema'), ''), t.sistema);
    if v_sis = t.sistema then
      v_quem := public.tarefas_resolver_responsavel(coalesce(a->'responsavel', '{"tipo":"fila"}'::jsonb), v_base,
                                                    coalesce(a->>'time_id', t.time_id), nullif(a->>'quadro_id', '')::uuid);
      insert into public.tarefas (
        sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, quadro_id, coluna_id, status,
        prioridade, prazo, sla_horas_uteis, ref_tipo, ref_id, pedido_id, tarefa_mae_sistema, tarefa_mae_id, chave_idempotencia
      ) values (
        t.sistema, coalesce(nullif(a->>'tipo', ''), 'robo'),
        public.tarefas_preencher_modelo(a->>'titulo', v_base),
        public.tarefas_preencher_modelo(a->>'descricao', v_base),
        nullif(v_quem->>'colaborador_id', '')::uuid, v_quem->>'origem',
        coalesce(a->>'time_id', t.time_id), nullif(a->>'quadro_id', '')::uuid, nullif(a->>'coluna_id', '')::uuid,
        coalesce((select c2.status from public.tarefa_colunas c2 where c2.id = nullif(a->>'coluna_id', '')::uuid), 'todo'),
        coalesce(nullif(a->>'prioridade', ''), 'medium'),
        case when a ? 'prazo_horas_uteis' then public.tarefas_prazo_horas_uteis(now(), (a->>'prazo_horas_uteis')::numeric) end,
        (a->>'prazo_horas_uteis')::numeric,
        t.ref_tipo, t.ref_id, t.pedido_id, t.sistema, t.id, v_chave
      )
      on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing
      returning id into v_id;
      return jsonb_build_object('tarefa_id', v_id, 'origem', v_quem->>'origem');
    end if;
    -- Outro sistema: pede pelo evento tarefa.solicitada (o dono de lá cria pelo inbox dele).
    if to_regprocedure('public.eventos_publicar(text,text,jsonb,jsonb,text,integer)') is null then
      raise exception 'kit de eventos ausente: pedido a % não sai', v_sis using errcode = 'P0001', hint = 'sem_kit_eventos';
    end if;
    v_id := public.eventos_publicar('tarefa.solicitada', t.sistema,
      jsonb_strip_nulls(jsonb_build_object(
        'sistema_destino', v_sis, 'sistema_dono', t.sistema, 'solicitacao_id', v_chave,
        'titulo', public.tarefas_preencher_modelo(a->>'titulo', v_base),
        'descricao', public.tarefas_preencher_modelo(a->>'descricao', v_base),
        'tipo', nullif(a->>'tipo', ''), 'time_id', nullif(a->>'time_id', ''), 'responsavel', a->'responsavel',
        'prioridade', nullif(a->>'prioridade', ''), 'prazo_horas_uteis', a->'prazo_horas_uteis',
        'robo_id', p_robo.id)),
      jsonb_strip_nulls(jsonb_build_object('tarefa_mae_id', t.id, 'pedido_id', t.pedido_id)), v_chave, 1);
    return jsonb_strip_nulls(jsonb_build_object('status', public.tarefas_status_publicacao(v_id),
                                                'outbox_id', case when v_id = 'sem_destino_ativo' then null else v_id end,
                                                'sistema_destino', v_sis));
  end if;
  raise exception 'ação de robô desconhecida: %', a->>'acao' using errcode = '22023', hint = 'robo_acao_desconhecida';
end;
$function$
;

-- tarefas_robo_acao_valida(a jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_robo_acao_valida(a jsonb)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select jsonb_typeof(a) = 'object' and case a->>'acao'
    when 'mover'        then (a->>'coluna_id') ~* '^[0-9a-f-]{36}$'
    when 'avisar'       then (a->>'modelo_id') ~* '^[0-9a-f-]{36}$'
                             and coalesce(a->>'para', 'responsavel') in ('responsavel', 'criador')
    when 'atribuir'     then public.tarefas_responsavel_valido(a->'responsavel')
    when 'comentar'     then length(btrim(coalesce(a->>'texto', ''))) between 1 and 2000
    when 'cancelar'     then length(btrim(coalesce(a->>'motivo', ''))) > 0
    when 'criar_tarefa' then length(btrim(coalesce(a->>'titulo', ''))) > 0
                             and (a->'responsavel' is null or public.tarefas_responsavel_valido(a->'responsavel'))
                             and (a->'prazo_horas_uteis' is null or jsonb_typeof(a->'prazo_horas_uteis') = 'number')
    else false end
$function$
;

-- tarefas_robo_antes_de_gravar()

CREATE OR REPLACE FUNCTION public.tarefas_robo_antes_de_gravar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.coluna_id is not null and not exists (
       select 1 from public.tarefa_colunas c where c.id = new.coluna_id and c.quadro_id = new.quadro_id) then
    raise exception 'coluna % não é do quadro % do robô', new.coluna_id, new.quadro_id
      using errcode = '23514', hint = 'robo_coluna_de_outro_quadro';
  end if;
  if tg_op = 'UPDATE' then
    if (to_jsonb(new) - 'versao' - 'atualizado_em') is distinct from (to_jsonb(old) - 'versao' - 'atualizado_em') then
      new.versao := old.versao + 1;
      new.atualizado_em := now();
    else
      new.versao := old.versao;
    end if;
  end if;
  return new;
end;
$function$
;

-- tarefas_robo_enfileirar(p_robo_id uuid, p_robo_versao integer, p_tarefa_id uuid, p_gatilho text, p_chave text, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_robo_enfileirar(p_robo_id uuid, p_robo_versao integer, p_tarefa_id uuid, p_gatilho text, p_chave text, p_dados jsonb DEFAULT '{}'::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_prof int := coalesce(nullif(current_setting('promo_tarefas.robo_profundidade', true), '')::int, 0) + 1;
  v_id uuid;
begin
  insert into public.tarefa_robo_execucoes (robo_id, robo_versao, tarefa_id, gatilho, chave_unica, profundidade,
                                            status, ultimo_erro, dados, terminada_em)
  values (p_robo_id, p_robo_versao, p_tarefa_id, p_gatilho, p_chave, v_prof,
          case when v_prof > 3 then 'ignorada' else 'pendente' end,
          case when v_prof > 3 then 'profundidade_maxima' end,
          coalesce(p_dados, '{}'::jsonb),
          case when v_prof > 3 then now() end)
  on conflict (chave_unica) do nothing
  returning id into v_id;
  return v_id;
end;
$function$
;

-- tarefas_robo_executar(p_execucao_id uuid, p_agora timestamp with time zone)

CREATE OR REPLACE FUNCTION public.tarefas_robo_executar(p_execucao_id uuid, p_agora timestamp with time zone DEFAULT now())
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  e public.tarefa_robo_execucoes%rowtype;
  rb public.tarefa_robos%rowtype;
  t public.tarefas%rowtype;
  a jsonb;
  v_ordem int := 0;
  v_acao text;
  v_det jsonb;
  v_passos jsonb := '[]'::jsonb;
  v_erro text;
  v_hint text;
  v_codigo text;
  v_status text;
  v_prof_antes text := current_setting('promo_tarefas.robo_profundidade', true);
  v_quem jsonb;
  v_sla numeric;
  v_alerta uuid;
  v_espera interval[] := array[interval '30 seconds', interval '1 minute', interval '2 minutes', interval '4 minutes'];
begin
  select * into e from public.tarefa_robo_execucoes
   where id = p_execucao_id and status in ('pendente', 'erro') for update skip locked;
  if not found then
    return null;
  end if;
  select * into rb from public.tarefa_robos where id = e.robo_id;
  select * into t from public.tarefas where id = e.tarefa_id;
  if not rb.ativo then
    update public.tarefa_robo_execucoes set status = 'ignorada', ultimo_erro = 'robo_desligado', terminada_em = now()
     where id = e.id;
    return 'ignorada';
  end if;
  if not public.tarefas_avaliar_condicao(rb.condicao, to_jsonb(t) || e.dados) then
    update public.tarefa_robo_execucoes set status = 'ignorada', ultimo_erro = 'condicao_falsa', terminada_em = now()
     where id = e.id;
    return 'ignorada';
  end if;

  e.tentativas := e.tentativas + 1;
  perform set_config('promo_tarefas.robo_profundidade', e.profundidade::text, true);
  begin
    for a in select * from jsonb_array_elements(rb.acoes) loop
      v_ordem := v_ordem + 1;
      v_acao := a->>'acao';
      v_det := public.tarefas_robo_acao(e, rb, v_ordem, a);
      v_passos := v_passos || jsonb_build_object('ordem', v_ordem, 'acao', v_acao,
                                                 'status', coalesce(v_det->>'status', 'ok'), 'detalhe', v_det);
    end loop;
    v_status := 'ok';
  exception when others then
    -- Tudo o que esta execução fez é desfeito; a tarefa fica como estava antes do robô.
    get stacked diagnostics v_erro = message_text, v_hint = pg_exception_hint, v_codigo = returned_sqlstate;
    select coalesce(jsonb_agg(p || jsonb_build_object('status', 'desfeito')), '[]'::jsonb) into v_passos
      from jsonb_array_elements(v_passos) p;
    v_passos := v_passos || jsonb_build_object('ordem', v_ordem, 'acao', v_acao, 'status', 'erro',
      'erro', v_erro, 'detalhe', jsonb_strip_nulls(jsonb_build_object('hint', nullif(v_hint, ''), 'codigo', v_codigo)));
    v_status := 'erro';
  end;
  perform set_config('promo_tarefas.robo_profundidade', coalesce(v_prof_antes, ''), true);

  insert into public.tarefa_robo_passos (execucao_id, tentativa, ordem, acao, status, detalhe, erro)
  select e.id, e.tentativas, (p->>'ordem')::int, p->>'acao', p->>'status', coalesce(p->'detalhe', '{}'::jsonb), p->>'erro'
    from jsonb_array_elements(v_passos) p;

  if v_status = 'ok' then
    update public.tarefa_robo_execucoes
       set status = 'ok', tentativas = e.tentativas, ultimo_erro = null, terminada_em = now()
     where id = e.id;
    if e.tarefa_alerta_id is not null then
      update public.tarefas set status = 'done',
             resultado = coalesce(nullif(btrim(resultado), ''), 'O robô voltou a rodar e terminou em ' || now())
       where id = e.tarefa_alerta_id and status not in ('done', 'cancelled');
    end if;
    return 'ok';
  end if;

  if e.tentativas < 5 then
    update public.tarefa_robo_execucoes
       set status = 'erro', tentativas = e.tentativas, ultimo_erro = v_erro,
           proxima_em = p_agora + v_espera[e.tentativas]
     where id = e.id;
    return 'erro';
  end if;

  -- 5ª falha: morta. O coordenador do time recebe a tarefa de tratar (uma por execução).
  v_sla := (public.tarefas_config('robo_parado_sla_horas_uteis', '4'::jsonb) #>> '{}')::numeric;
  v_quem := public.tarefas_resolver_responsavel(
    jsonb_build_object('tipo', 'papel',
                       'papel', public.tarefas_config('papel_coordenador', '"coordenador"'::jsonb) #>> '{}',
                       'departamento_id', coalesce(t.time_id, (select q.time_id from public.tarefa_quadros q where q.id = rb.quadro_id))),
    '{}'::jsonb, t.time_id);
  insert into public.tarefas (
    sistema, tipo, titulo, descricao, responsavel_id, responsavel_origem, time_id, status, prioridade,
    prazo, sla_horas_uteis, ref_tipo, ref_id, chave_idempotencia
  ) values (
    rb.sistema, 'robo_parado',
    left('Tratar robô parado: ' || rb.nome, 200),
    'O robô "' || rb.nome || '" falhou 5 vezes na tarefa "' || t.titulo || '" (' || t.id || '). Último erro: '
      || coalesce(v_erro, '?') || '. A tarefa ficou onde estava. Corrija a causa e reprocesse a execução ' || e.id || '.',
    nullif(v_quem->>'colaborador_id', '')::uuid,
    case when v_quem->>'colaborador_id' is not null then 'papel' else 'fila' end,
    coalesce(t.time_id, (select q.time_id from public.tarefa_quadros q where q.id = rb.quadro_id)),
    'todo', 'high', public.tarefas_prazo_horas_uteis(now(), v_sla), v_sla, 'tarefa', t.id, 'robo_parado:' || e.id
  )
  on conflict (chave_idempotencia) where chave_idempotencia is not null do nothing
  returning id into v_alerta;
  update public.tarefa_robo_execucoes
     set status = 'morta', tentativas = e.tentativas, ultimo_erro = v_erro, terminada_em = now(),
         tarefa_alerta_id = coalesce(v_alerta, tarefa_alerta_id)
   where id = e.id;
  return 'morta';
end;
$function$
;

-- tarefas_robo_guardar_versao()

CREATE OR REPLACE FUNCTION public.tarefas_robo_guardar_versao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.tarefa_robo_versoes (robo_id, versao, dados)
  values (new.id, new.versao, to_jsonb(new))
  on conflict (robo_id, versao) do nothing;
  return null;
end;
$function$
;

-- tarefas_robo_ligar(p_id uuid, p_ativo boolean)

CREATE OR REPLACE FUNCTION public.tarefas_robo_ligar(p_id uuid, p_ativo boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_time text;
begin
  select q.time_id into v_time
    from public.tarefa_robos r join public.tarefa_quadros q on q.id = r.quadro_id
   where r.id = p_id;
  if v_time is null then
    return jsonb_build_object('ok', false, 'error', 'robo_nao_encontrado');
  end if;
  if not public.tarefas_pode_configurar(v_time) then
    return jsonb_build_object('ok', false, 'error', 'sem_permissao');
  end if;
  update public.tarefa_robos set ativo = p_ativo where id = p_id;
  return jsonb_build_object('ok', true, 'ativo', p_ativo);
end;
$function$
;

-- tarefas_robo_salvar(p_robo jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_robo_salvar(p_robo jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id        uuid  := nullif(btrim(coalesce(p_robo->>'id', '')), '')::uuid;
  v_quadro    uuid  := nullif(btrim(coalesce(p_robo->>'quadro_id', '')), '')::uuid;
  v_gatilho   text  := btrim(coalesce(p_robo->>'gatilho', ''));
  v_acoes     jsonb := coalesce(p_robo->'acoes', '[]'::jsonb);
  v_condicao  jsonb := coalesce(p_robo->'condicao', '[]'::jsonb);
  v_coluna    uuid  := nullif(btrim(coalesce(p_robo->>'coluna_id', '')), '')::uuid;
  v_campo     text  := nullif(btrim(coalesce(p_robo->>'campo', '')), '');
  v_evento    text  := nullif(btrim(coalesce(p_robo->>'evento', '')), '');
  v_regra     uuid  := nullif(btrim(coalesce(p_robo->>'regra_id', '')), '')::uuid;
  v_chave     text  := nullif(btrim(coalesce(p_robo->>'chave_negocio', '')), '');
  v_time      text;
  v_time_atual text;
  v_acao      jsonb;
  v_modelo    uuid;
begin
  if v_quadro is null then
    return jsonb_build_object('ok', false, 'error', 'quadro_obrigatorio');
  end if;
  select q.time_id into v_time from public.tarefa_quadros q where q.id = v_quadro;
  if v_time is null then
    return jsonb_build_object('ok', false, 'error', 'quadro_nao_encontrado');
  end if;

  -- Alterar confere o time ATUAL e o de destino: sem isso, quem manda num quadro
  -- puxaria para ele o robô de outro time só trocando o `quadro_id`.
  if v_id is not null then
    select q.time_id into v_time_atual
      from public.tarefa_robos r join public.tarefa_quadros q on q.id = r.quadro_id
     where r.id = v_id;
    if v_time_atual is null then
      return jsonb_build_object('ok', false, 'error', 'robo_nao_encontrado');
    end if;
    if not public.tarefas_pode_configurar(v_time_atual) then
      return jsonb_build_object('ok', false, 'error', 'sem_permissao');
    end if;
  end if;
  if not public.tarefas_pode_configurar(v_time) then
    return jsonb_build_object('ok', false, 'error', 'sem_permissao');
  end if;

  if length(btrim(coalesce(p_robo->>'sistema', ''))) = 0
     or length(btrim(coalesce(p_robo->>'nome', ''))) = 0 then
    return jsonb_build_object('ok', false, 'error', 'campo_obrigatorio_vazio');
  end if;
  if v_gatilho not in ('entrar_coluna', 'sair_coluna', 'criada', 'comentario',
                       'campo_mudou', 'prazo_vencido', 'evento') then
    return jsonb_build_object('ok', false, 'error', 'gatilho_invalido');
  end if;
  if v_gatilho in ('entrar_coluna', 'sair_coluna') and v_coluna is null then
    return jsonb_build_object('ok', false, 'error', 'coluna_obrigatoria');
  end if;
  if v_coluna is not null and not exists (
       select 1 from public.tarefa_colunas c where c.id = v_coluna and c.quadro_id = v_quadro) then
    return jsonb_build_object('ok', false, 'error', 'coluna_de_outro_quadro');
  end if;
  if v_gatilho = 'campo_mudou' and coalesce(v_campo, '') not in
       ('status', 'prioridade', 'responsavel_id', 'prazo', 'etiquetas',
        'titulo', 'descricao', 'coluna_id', 'motivo_espera', 'resultado') then
    return jsonb_build_object('ok', false, 'error', 'campo_invalido');
  end if;
  -- O gatilho `evento` exige a regra e a chave que casam o evento com a tarefa.
  if v_gatilho = 'evento' and (v_evento is null or v_regra is null or v_chave is null) then
    return jsonb_build_object('ok', false, 'error', 'evento_incompleto');
  end if;
  if v_regra is not null and not exists (select 1 from public.regras_tarefa g where g.id = v_regra) then
    return jsonb_build_object('ok', false, 'error', 'regra_nao_encontrada');
  end if;
  if not public.tarefas_condicao_valida(v_condicao) then
    return jsonb_build_object('ok', false, 'error', 'condicao_invalida');
  end if;
  if jsonb_typeof(v_acoes) <> 'array' or jsonb_array_length(v_acoes) < 1 then
    return jsonb_build_object('ok', false, 'error', 'sem_acao');
  end if;
  if jsonb_array_length(v_acoes) > 10 then
    return jsonb_build_object('ok', false, 'error', 'acoes_demais');
  end if;

  for v_acao in select * from jsonb_array_elements(v_acoes) loop
    if not public.tarefas_robo_acao_valida(v_acao) then
      return jsonb_build_object('ok', false, 'error', 'acao_invalida', 'acao', v_acao->>'acao');
    end if;
    -- "mover" para coluna de outro quadro passa no check da ação (que só olha o
    -- formato do id) e só quebraria ao rodar, com a tarefa já parada.
    if v_acao->>'acao' = 'mover' and not exists (
         select 1 from public.tarefa_colunas c
          where c.id = (v_acao->>'coluna_id')::uuid and c.quadro_id = v_quadro) then
      return jsonb_build_object('ok', false, 'error', 'coluna_de_outro_quadro');
    end if;
    -- "avisar" com modelo não aprovado monta um robô que nunca avisa: o motor
    -- exige modelo aprovado na hora de executar.
    if v_acao->>'acao' = 'avisar' then
      v_modelo := (v_acao->>'modelo_id')::uuid;
      if not exists (select 1 from public.tarefa_modelos_aviso m
                      where m.id = v_modelo and m.ativo and m.aprovado_em is not null) then
        return jsonb_build_object('ok', false, 'error', 'modelo_nao_aprovado');
      end if;
    end if;
  end loop;

  if v_id is null then
    insert into public.tarefa_robos
      (sistema, quadro_id, nome, gatilho, coluna_id, campo, evento, regra_id,
       chave_negocio, condicao, acoes, ativo)
    values
      (btrim(p_robo->>'sistema'), v_quadro, btrim(p_robo->>'nome'), v_gatilho, v_coluna,
       v_campo, v_evento, v_regra, v_chave, v_condicao, v_acoes,
       coalesce((p_robo->>'ativo')::boolean, true))
    returning id into v_id;
  else
    update public.tarefa_robos set
      sistema       = btrim(p_robo->>'sistema'),
      quadro_id     = v_quadro,
      nome          = btrim(p_robo->>'nome'),
      gatilho       = v_gatilho,
      coluna_id     = v_coluna,
      campo         = v_campo,
      evento        = v_evento,
      regra_id      = v_regra,
      chave_negocio = v_chave,
      condicao      = v_condicao,
      acoes         = v_acoes,
      ativo         = coalesce((p_robo->>'ativo')::boolean, ativo)
    where id = v_id;
  end if;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$function$
;

-- tarefas_robos_disparar()

CREATE OR REPLACE FUNCTION public.tarefas_robos_disparar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_quadro uuid := coalesce(new.quadro_id, (select c.quadro_id from public.tarefa_colunas c where c.id = new.coluna_id));
  v_quadro_antes uuid;
  rb public.tarefa_robos%rowtype;
  v_chave text;
begin
  if tg_op = 'UPDATE' then
    v_quadro_antes := coalesce(old.quadro_id, (select c.quadro_id from public.tarefa_colunas c where c.id = old.coluna_id));
  end if;
  if v_quadro is null and v_quadro_antes is null then
    return null;
  end if;
  for rb in
    select * from public.tarefa_robos r
     where r.ativo and r.quadro_id in (v_quadro, v_quadro_antes)
       and r.gatilho in ('entrar_coluna', 'sair_coluna', 'criada', 'campo_mudou')
     order by r.criado_em, r.id
  loop
    v_chave := null;
    if rb.gatilho = 'entrar_coluna' and new.coluna_id = rb.coluna_id
       and (tg_op = 'INSERT' or old.coluna_id is distinct from new.coluna_id) then
      v_chave := 'entrar:v' || new.versao;
    elsif rb.gatilho = 'sair_coluna' and tg_op = 'UPDATE' and old.coluna_id = rb.coluna_id
          and new.coluna_id is distinct from old.coluna_id then
      v_chave := 'sair:v' || new.versao;
    elsif rb.gatilho = 'criada' and tg_op = 'INSERT' and rb.quadro_id = v_quadro then
      v_chave := 'criada';
    elsif rb.gatilho = 'campo_mudou' and tg_op = 'UPDATE' and rb.quadro_id = v_quadro
          and (to_jsonb(new) -> rb.campo) is distinct from (to_jsonb(old) -> rb.campo) then
      v_chave := 'campo:' || rb.campo || ':v' || new.versao;
    end if;
    continue when v_chave is null;
    perform public.tarefas_robo_enfileirar(rb.id, rb.versao, new.id, rb.gatilho,
                                           'robo:' || rb.id || ':' || new.id || ':' || v_chave);
  end loop;
  return null;
end;
$function$
;

-- tarefas_robos_disparar_comentario()

CREATE OR REPLACE FUNCTION public.tarefas_robos_disparar_comentario()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_quadro uuid;
  rb public.tarefa_robos%rowtype;
begin
  select coalesce(t.quadro_id, c.quadro_id) into v_quadro
    from public.tarefas t left join public.tarefa_colunas c on c.id = t.coluna_id
   where t.id = new.tarefa_id;
  for rb in select * from public.tarefa_robos r
             where r.ativo and r.gatilho = 'comentario' and r.quadro_id = v_quadro order by r.criado_em, r.id loop
    perform public.tarefas_robo_enfileirar(rb.id, rb.versao, new.tarefa_id, 'comentario',
      'robo:' || rb.id || ':' || new.tarefa_id || ':comentario:' || new.id,
      jsonb_build_object('comentario', jsonb_build_object('id', new.id, 'texto', new.texto, 'autor_tipo', new.autor_tipo)));
  end loop;
  return null;
end;
$function$
;

-- tarefas_robos_reprocessar(p_execucao_id uuid)

CREATE OR REPLACE FUNCTION public.tarefas_robos_reprocessar(p_execucao_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.tarefa_robo_execucoes
     set status = 'pendente', tentativas = 0, proxima_em = now(), terminada_em = null
   where id = p_execucao_id and status in ('morta', 'erro');
  return found;
end;
$function$
;

-- tarefas_robos_rodar(p_limite integer, p_agora timestamp with time zone)

CREATE OR REPLACE FUNCTION public.tarefas_robos_rodar(p_limite integer DEFAULT 100, p_agora timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id uuid;
  v_status text;
  v_conta jsonb := '{"ok":0,"erro":0,"morta":0,"ignorada":0}'::jsonb;
  v_prazos int := 0;
  v_n int := 0;
begin
  insert into public.tarefa_robo_execucoes (robo_id, robo_versao, tarefa_id, gatilho, chave_unica)
  select r.id, r.versao, t.id, 'prazo_vencido',
         'robo:' || r.id || ':' || t.id || ':prazo:' || floor(extract(epoch from t.prazo))::bigint
    from public.tarefa_robos r
    join public.tarefas t on coalesce(t.quadro_id, (select c.quadro_id from public.tarefa_colunas c where c.id = t.coluna_id)) = r.quadro_id
   where r.ativo and r.gatilho = 'prazo_vencido'
     and t.prazo < p_agora and t.status not in ('done', 'cancelled')
  on conflict (chave_unica) do nothing;
  get diagnostics v_prazos = row_count;

  loop
    exit when v_n >= p_limite;
    select e.id into v_id from public.tarefa_robo_execucoes e
     where e.status in ('pendente', 'erro') and e.proxima_em <= p_agora
     order by e.proxima_em, e.criado_em, e.id
     limit 1 for update skip locked;
    exit when v_id is null;
    v_status := public.tarefas_robo_executar(v_id, p_agora);
    v_n := v_n + 1;
    if v_status is not null then
      v_conta := jsonb_set(v_conta, array[v_status], to_jsonb((v_conta->>v_status)::int + 1));
    end if;
    v_id := null;
  end loop;
  v_conta := v_conta || jsonb_build_object('executadas', v_n, 'prazos_enfileirados', v_prazos);
  -- O que falhou no recebimento volta aqui (0.23.3): os efeitos do kit e, se houver, a caixa de eventos.
  v_n := public.tarefas_reprocessar_erros(p_limite, p_agora);
  perform public.acesso_ligar_logins();                -- login que nasceu depois da pessoa (0.23.4)
  if to_regprocedure('public.eventos_reprocessar_erros(integer)') is not null then
    v_n := v_n + public.eventos_reprocessar_erros(p_limite);
  end if;
  return v_conta || case when v_n > 0 then jsonb_build_object('avisos_refeitos', v_n) else '{}'::jsonb end;
end;
$function$
;

-- tarefas_rodizio_escolher(p_chave text, p_membros uuid[], p_criterio text, p_quadro_id uuid, p_time_id text)

CREATE OR REPLACE FUNCTION public.tarefas_rodizio_escolher(p_chave text, p_membros uuid[], p_criterio text, p_quadro_id uuid, p_time_id text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_ultimo uuid;
  v_escolhido uuid;
begin
  if coalesce(cardinality(p_membros), 0) = 0 then
    return null;
  end if;
  insert into public.tarefa_rodizio_posicao (chave) values (p_chave) on conflict (chave) do nothing;
  select r.ultimo_colaborador_id into v_ultimo
    from public.tarefa_rodizio_posicao r where r.chave = p_chave for update;
  select m.id into v_escolhido
    from unnest(p_membros) as m(id)
   order by case when p_criterio = 'menor_carga' then
              (select count(*) from public.tarefas t
                where t.responsavel_id = m.id and t.status not in ('done', 'cancelled')
                  and case when p_quadro_id is not null then t.quadro_id = p_quadro_id
                           else t.time_id is not distinct from p_time_id end)
            else 0 end,
            (v_ultimo is not null and m.id <= v_ultimo),
            m.id
   limit 1;
  update public.tarefa_rodizio_posicao
     set ultimo_colaborador_id = v_escolhido, atualizado_em = now()
   where chave = p_chave;
  return v_escolhido;
end;
$function$
;

-- tarefas_sistema_da_casa()

CREATE OR REPLACE FUNCTION public.tarefas_sistema_da_casa()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(nullif(public.tarefas_config('aviso_parado', '{}'::jsonb)->>'sistema', ''),
    (select r.sistema from public.regras_tarefa r group by r.sistema order by count(*) desc, r.sistema limit 1),
    (select q.sistema from public.tarefa_quadros q group by q.sistema order by count(*) desc, q.sistema limit 1))
$function$
;

-- tarefas_somar_dias_uteis(p_inicio date, p_n integer, p_feriados date[])

CREATE OR REPLACE FUNCTION public.tarefas_somar_dias_uteis(p_inicio date, p_n integer, p_feriados date[])
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select public.tarefas_andar_dias_uteis(p_inicio, p_n, 1, p_feriados);
$function$
;

-- tarefas_somar_horas_uteis(p_inicio timestamp with time zone, p_horas numeric, p_feriados date[], p_abre time without time zone, p_fecha time without time zone, p_fuso text)

CREATE OR REPLACE FUNCTION public.tarefas_somar_horas_uteis(p_inicio timestamp with time zone, p_horas numeric, p_feriados date[] DEFAULT '{}'::date[], p_abre time without time zone DEFAULT '08:00:00'::time without time zone, p_fecha time without time zone DEFAULT '18:00:00'::time without time zone, p_fuso text DEFAULT 'America/Sao_Paulo'::text)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_local  timestamp;
  v_dia    date;
  v_hora   time;
  v_resta  interval;
  v_livre  interval;
begin
  if p_inicio is null or p_horas is null then
    return null;
  end if;
  if p_horas < 0 or p_horas > 20000 then
    raise exception 'horas_uteis_fora_da_faixa: %', p_horas using errcode = '22023';
  end if;
  if p_abre is null or p_fecha is null or p_abre >= p_fecha or p_fuso is null then
    raise exception 'janela_invalida: % a % (%)', p_abre, p_fecha, p_fuso using errcode = '22023';
  end if;
  if p_horas = 0 then
    return p_inicio;
  end if;

  v_local := p_inicio at time zone p_fuso;
  v_dia := v_local::date;
  v_hora := v_local::time;
  v_resta := p_horas * interval '1 hour';

  for i in 1..3700 loop
    if v_hora < p_fecha and public.tarefas_dia_util(v_dia, p_feriados) then
      if v_hora < p_abre then
        v_hora := p_abre;
      end if;
      v_livre := p_fecha - v_hora;
      if v_resta <= v_livre then
        return (v_dia + v_hora + v_resta) at time zone p_fuso;
      end if;
      v_resta := v_resta - v_livre;
    end if;
    v_dia := v_dia + 1;
    v_hora := p_abre;
  end loop;
  raise exception 'horas_uteis_longe_demais: % horas', p_horas using errcode = '22023';
end;
$function$
;

-- tarefas_status_publicacao(p_retorno text)

CREATE OR REPLACE FUNCTION public.tarefas_status_publicacao(p_retorno text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when p_retorno is null then 'sem_destino'
    when p_retorno = 'sem_destino_ativo' then 'sem_destino'
    else 'ok'
  end
$function$
;

-- tarefas_subtrair_dias_uteis(p_fim date, p_n integer, p_feriados date[])

CREATE OR REPLACE FUNCTION public.tarefas_subtrair_dias_uteis(p_fim date, p_n integer, p_feriados date[])
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select public.tarefas_andar_dias_uteis(p_fim, p_n, -1, p_feriados);
$function$
;

-- tarefas_tirar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)

CREATE OR REPLACE FUNCTION public.tarefas_tirar_acesso(p_tipo text, p_evento_id uuid, p_dados jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_id   uuid := coalesce(nullif(p_dados->>'colaborador_id', ''), nullif(p_dados->>'dp_colaborador_id', ''))::uuid;
  v_em   timestamptz;
  v_desligado boolean := p_tipo = 'colaborador.desligado' or lower(btrim(coalesce(p_dados->>'status', ''))) = 'desligado';
begin
  if v_id is null or not (v_desligado or lower(btrim(coalesce(p_dados->>'ativo', ''))) = 'false') then
    return false;
  end if;
  begin
    v_em := nullif(p_dados->>'atualizado_em', '')::timestamptz;
  exception when others then
    v_em := null;                                     -- data ruim não segura a retirada
  end;
  -- Aviso mais velho que o último aplicado: a pessoa pode ter voltado depois dele.
  if exists (select 1 from public.acesso_usuario u where u.dp_colaborador_id = v_id and u.dp_atualizado_em > v_em) then
    return false;
  end if;
  update public.acesso_usuario set ativo = false, atualizado_em = now()
   where (dp_colaborador_id = v_id or colaborador_id = v_id) and ativo;
  if v_desligado then
    v_em := public.tarefas_hora_da_retirada(coalesce(v_em, public.tarefas_hora_do_fato(p_dados), now()));
    update public.acesso_papeis set ativo = false, atualizado_em = now(), origem_evento_id = p_evento_id, fato_em = v_em
     where colaborador_id = v_id and ativo and (fato_em is null or fato_em <= v_em);
    perform public.tarefas_marcar_papel_tirado(v_id, '#tudo', '#tudo', p_evento_id, v_em);
  end if;
  return true;
end;
$function$
;

-- tarefas_trata_tipo(p_tipo text)

CREATE OR REPLACE FUNCTION public.tarefas_trata_tipo(p_tipo text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  return p_tipo in ('kit.rota.teste', 'tarefa.solicitada', 'singu.carteira.transferida',
                    'acesso.provisionar', 'acesso.revogar',
                    'calendario.feriado.criado', 'calendario.feriado.alterado', 'calendario.feriado.removido',
                    'colaborador.criado', 'colaborador.atualizado', 'colaborador.cargo.alterado', 'colaborador.desligado',
                    'ferias.solicitada', 'ferias.aprovada', 'ferias.iniciada', 'ferias.concluida', 'ferias.cancelada', 'ferias.alterada')
      or exists (select 1 from public.regras_tarefa r where r.ativa and (r.evento = p_tipo or r.evento_conclusao = p_tipo))
      or exists (select 1 from public.tarefa_robos b where b.ativo and b.gatilho = 'evento' and b.evento = p_tipo);
end;
$function$
;

-- tarefas_ultimo_dia_util_ate(p_data date, p_feriados date[])

CREATE OR REPLACE FUNCTION public.tarefas_ultimo_dia_util_ate(p_data date, p_feriados date[])
 RETURNS date
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare
  v_dia date := p_data;
begin
  if p_data is null then
    return null;
  end if;
  for i in 1..3700 loop
    if public.tarefas_dia_util(v_dia, p_feriados) then
      return v_dia;
    end if;
    v_dia := v_dia - 1;
  end loop;
  raise exception 'sem_dia_util_em_10_anos: %', p_data using errcode = '22023';
end;
$function$
;

-- tarefas_valor(p_dados jsonb, p_campo text)

CREATE OR REPLACE FUNCTION public.tarefas_valor(p_dados jsonb, p_campo text)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select p_dados #> string_to_array(p_campo, '.')
$function$
;

-- tarefas_varrer_atrasos(p_agora timestamp with time zone)

CREATE OR REPLACE FUNCTION public.tarefas_varrer_atrasos(p_agora timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c_fuso  constant text := 'America/Sao_Paulo';
  c_abre  constant interval := interval '8 hours';   -- 08:00
  v_hoje  date;
  v_dia   timestamptz;
  v_chave text;
  v_dias  int;
  v_horas numeric;
  v_id    text;                        -- id do outbox ou 'sem_destino_ativo'
  v_n     int := 0;
  t       public.tarefas%rowtype;
begin
  if p_agora is null then
    raise exception 'varrer_atrasos_sem_data' using errcode = '22023';
  end if;
  if to_regprocedure('public.eventos_publicar(text,text,jsonb,jsonb,text,integer)') is null then
    return 0;
  end if;
  -- Ninguem assina tarefa.atrasada: nao publica. Sem isto cada tarefa atrasada
  -- viraria 1 linha por dia em evento_publicacao_falha (sem_destino).
  if not exists (select 1 from public.evento_destinos d
                  where d.ativo and ('tarefa.atrasada' = any (d.tipos) or '*' = any (d.tipos))) then
    return 0;
  end if;
  v_hoje := (p_agora at time zone c_fuso)::date;
  if not public.tarefas_eh_dia_util(v_hoje) then
    return 0;
  end if;
  v_dia := v_hoje::timestamp at time zone c_fuso;

  for t in
    select * from public.tarefas
     where status not in ('done', 'cancelled') and prazo is not null and isfinite(prazo) and prazo < p_agora
     order by prazo, id
  loop
    v_chave := 'tarefa:' || t.id || ':atraso:' || to_char(v_hoje, 'YYYY-MM-DD');
    -- Ja publicado hoje: eventos_publicar devolveria o mesmo id; aqui so conta o novo.
    continue when exists (select 1 from public.outbox o where o.tipo = 'tarefa.atrasada' and o.chave_unica = v_chave);

    begin
      -- Primeiro as horas: levanta 22023 se o prazo e longe demais, antes do laco por dia.
      v_horas := round(public.tarefas_horas_uteis_entre(t.prazo, p_agora), 2);
      select count(*) into v_dias
        from generate_series((t.prazo at time zone c_fuso)::date, v_hoje, interval '1 day') as d
       where d::date + c_abre > (t.prazo at time zone c_fuso)
         and public.tarefas_eh_dia_util(d::date);
      continue when v_dias < 1;     -- venceu hoje depois da abertura: conta a partir de amanha

      v_id := public.eventos_publicar(
        'tarefa.atrasada', t.sistema,
        jsonb_strip_nulls(jsonb_build_object(
          'sistema_dono', t.sistema,
          'versao_dono', t.versao,
          'titulo', t.titulo,
          'tipo', t.tipo,
          'prazo', t.prazo,
          'dia', v_dia,
          'dias_uteis_atraso', v_dias,
          'atraso_horas_uteis', v_horas,
          'origem', public.tarefas_origem(t.regra_id, t.criado_por_id, t.responsavel_id),
          'responsavel_colaborador_id', t.responsavel_id)),
        jsonb_strip_nulls(jsonb_build_object('tarefa_dono_id', t.id, 'dp_colaborador_id', t.responsavel_id)),
        v_chave,
        1);
      if v_id is not null and v_id <> 'sem_destino_ativo' then
        v_n := v_n + 1;
      end if;
    exception when others then
      raise warning 'promo-tarefas: atraso da tarefa % nao publicado: %', t.id, sqlerrm;
    end;
  end loop;
  return v_n;
end;
$function$
;



