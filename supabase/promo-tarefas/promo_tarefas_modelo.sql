-- =============================================================================
-- promo-tarefas — migration-MODELO (RB-003 · DD-88 · anexo de tarefas §2.2–2.3)
--
-- Cada sistema copia este arquivo para `supabase/migrations/<versão sem colisão>_promo_tarefas.sql`
-- na PR de adoção (a versão segue a regra de cada repositório). Não é aplicado
-- daqui: este repositório não tem banco.
--
-- Tabelas (11 do módulo + acesso_usuario): tarefas, tarefa_quadros, tarefa_colunas,
-- tarefa_checklist, tarefa_comentarios, tarefa_anexos, tarefa_eventos,
-- regras_tarefa, tarefa_inbox, tarefa_feriados, tarefa_motivos_cancelamento. GRANT + RLS + policy na mesma migration.
--
-- Quem é "eu": o colaborador do DP V3 ligado ao login (`acesso_usuario`,
-- desenho de acessos §4.5/§4.9). Conta inativa ou vencida = ninguém (corrige K5).
-- Nada é apagado: não há DELETE para o app (cancelar com motivo, RN-11).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Quem é o usuário logado no vocabulário do DP V3
-- -----------------------------------------------------------------------------
-- Cópia local por sistema, alimentada pelos eventos `colaborador.*` e
-- `acesso.provisionar|alterado|revogar` do DP (RB-006); até lá, carga manual
-- pela TI (service_role). Quando o componente `promo-acessos` existir, ele é o
-- dono desta tabela (mesmo nome e colunas: `create ... if not exists`).
create table if not exists public.acesso_usuario (
  colaborador_id  uuid primary key,              -- colaboradores.id do DP V3
  auth_user_id    uuid unique,                   -- auth.users.id deste sistema
  email           text not null,                 -- e-mail corporativo (login Google)
  ativo           boolean not null default true,
  valido_ate      timestamptz,                   -- null = sem prazo
  departamento_id text,                          -- taxonomia do DP V3 (Parte 4.0)
  chefe_id        uuid,                          -- colaborador_id do chefe imediato
  atualizado_em   timestamptz not null default now()
);
create index if not exists acesso_usuario_departamento_idx on public.acesso_usuario (departamento_id);
create index if not exists acesso_usuario_chefe_idx on public.acesso_usuario (chefe_id);
-- Cargo do colaborador no DP V3 (plano 200, etapa A-03): decide quem vê o quadro
-- do tipo 'cargo'. Mesma origem das outras colunas (eventos colaborador.* do DP).
alter table public.acesso_usuario add column if not exists cargo_id text;

alter table public.acesso_usuario enable row level security;
revoke all on public.acesso_usuario from anon, authenticated;
grant select on public.acesso_usuario to authenticated;
grant all on public.acesso_usuario to service_role;
drop policy if exists acesso_usuario_ler_proprio on public.acesso_usuario;
create policy acesso_usuario_ler_proprio on public.acesso_usuario
  for select to authenticated using (auth_user_id = auth.uid());

-- auth.uid() → colaborador_id; NULL se a conta está inativa ou vencida.
create or replace function public.tarefas_meu_colaborador_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.colaborador_id
    from public.acesso_usuario u
   where u.auth_user_id = auth.uid()
     and u.ativo
     and (u.valido_ate is null or u.valido_ate > now())
$$;

-- Gancho de permissão das tarefas. Hoje: nível P (responsável ou criador),
-- o chefe imediato do responsável e a fila sem dono do meu departamento.
-- Visão de departamento inteiro / todos depende do NÍVEL DO PAPEL, que é do
-- `promo-acessos`: quando `acesso_pode(...)` existir, o corpo desta função passa
-- a ser `select public.acesso_pode('tarefa', p_acao, p_responsavel_id, p_criado_por_id, ...)`.
create or replace function public.tarefas_pode(
  p_acao text,
  p_responsavel_id uuid,
  p_criado_por_id uuid,
  p_time_id text
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();
  v_meu_dep text;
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
    select u.departamento_id into v_meu_dep from public.acesso_usuario u where u.colaborador_id = v_eu;
    return v_meu_dep is not null and v_meu_dep = p_time_id;  -- fila sem dono do meu time
  end if;
  return false;
end;
$$;

-- Regra de negocio (0.15.1): depois de criada, o prazo so muda por quem CRIOU a
-- tarefa ou pelo CHEFE IMEDIATO do responsavel. O responsavel, sozinho, nao empurra
-- o proprio prazo (fugiria da penalidade diaria de tarefa.atrasada). Tarefa de regra
-- (criado_por_id null) so tem o chefe. Usada pelo gatilho tarefas_antes_de_gravar.
create or replace function public.tarefas_pode_mudar_prazo(p_responsavel_id uuid, p_criado_por_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_eu uuid := public.tarefas_meu_colaborador_id();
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
$$;

revoke all on function public.tarefas_meu_colaborador_id() from public, anon;
revoke all on function public.tarefas_pode(text, uuid, uuid, text) from public, anon;
revoke all on function public.tarefas_pode_mudar_prazo(uuid, uuid) from public, anon;
grant execute on function public.tarefas_meu_colaborador_id() to authenticated, service_role;
grant execute on function public.tarefas_pode(text, uuid, uuid, text) to authenticated, service_role;
grant execute on function public.tarefas_pode_mudar_prazo(uuid, uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 0.1 Calendário: feriados espelhados do DP V3 e prazo em horas úteis
-- -----------------------------------------------------------------------------
-- DD-89 / DEC-02: o DP V3 é a fonte única de feriado e de expediente. Aqui só
-- vive o espelho local, alimentado pelo evento `calendario.feriado.criado` e
-- `calendario.feriado.removido` (RB-005). Colunas do DP: `data`, `descricao`
-- (→ `nome`) e `tipo` (→ `origem`: nacional | estadual | municipal).
create table if not exists public.tarefa_feriados (
  data          date primary key,
  nome          text,
  origem        text,                                  -- nacional | estadual | municipal
  atualizado_em timestamptz not null default now()
);

alter table public.tarefa_feriados enable row level security;
revoke all on public.tarefa_feriados from anon, authenticated;
grant select on public.tarefa_feriados to authenticated;
grant all on public.tarefa_feriados to service_role;
drop policy if exists tarefa_feriados_ler on public.tarefa_feriados;
create policy tarefa_feriados_ler on public.tarefa_feriados
  for select to authenticated using (true);           -- feriado não é dado de ninguém

-- Dia útil = seg–sex fora do espelho de feriados (mesma régua do
-- `eh_dia_util_br()` do DP V3, que também é ISODOW 1–5 menos feriado).
create or replace function public.tarefas_eh_dia_util(p_data date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select extract(isodow from p_data) between 1 and 5
     and not exists (select 1 from public.tarefa_feriados f where f.data = p_data);
$$;

-- Prazo em horas úteis (RN-16, régua da Parte 5.11): fuso America/Sao_Paulo,
-- expediente das 08:00 às 18:00 de segunda a sexta, feriado pula para o próximo
-- dia útil. Começar fora do expediente conta a partir da próxima abertura.
--
-- Degradação prevista: com o espelho de feriados VAZIO a função devolve
-- `p_inicio + p_horas` em horas corridas, nunca null. Sem o calendário do DP não
-- há como contar hora útil, e um prazo errado em hora útil é pior que um prazo
-- corrido explícito — a tarefa nasce com prazo de qualquer jeito (hoje nasce sem).
create or replace function public.tarefas_prazo_horas_uteis(
  p_inicio timestamptz,
  p_horas numeric
)
returns timestamptz
language plpgsql
stable
security definer
set search_path = ''
as $$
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
  if not exists (select 1 from public.tarefa_feriados) then
    return p_inicio + (p_horas * interval '1 hour');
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
$$;

-- Horas uteis entre dois instantes: o inverso de tarefas_prazo_horas_uteis, na
-- MESMA regua (fuso, expediente 08:00-18:00, seg-sex, feriados do espelho) e com a
-- mesma degradacao (espelho vazio = horas corridas). As constantes repetem as de
-- cima de proposito; o teste de ida e volta (edge/testes/ponte.test.ts) cobra que
-- horas_uteis_entre(t, prazo_horas_uteis(t, h)) = h, entao as duas nao se separam.
-- fim <= inicio devolve 0 (concluiu antes do prazo = no prazo); null ou +-infinity
-- devolve null (sem medida). Janela de mais de 4000 dias (~11 anos, a mesma trava de
-- tarefas_prazo_horas_uteis) levanta 22023: o laco por dia nao fica sem fim.
create or replace function public.tarefas_horas_uteis_entre(
  p_inicio timestamptz,
  p_fim timestamptz
)
returns numeric
language plpgsql
stable
security definer
set search_path = ''
as $$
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
  if not exists (select 1 from public.tarefa_feriados) then
    return extract(epoch from (p_fim - p_inicio)) / 3600;
  end if;

  return coalesce((
    select sum(greatest(0, extract(epoch from (least(v_fim, g.dia + c_fecha) - greatest(v_ini, g.dia + c_abre))) / 3600))
      from (select d::date as dia from generate_series(v_ini::date, v_fim::date, interval '1 day') as d) g
     where public.tarefas_eh_dia_util(g.dia)
  ), 0);
end;
$$;

revoke all on function public.tarefas_eh_dia_util(date) from public, anon;
revoke all on function public.tarefas_prazo_horas_uteis(timestamptz, numeric) from public, anon;
revoke all on function public.tarefas_horas_uteis_entre(timestamptz, timestamptz) from public, anon;
grant execute on function public.tarefas_eh_dia_util(date) to authenticated, service_role;
grant execute on function public.tarefas_prazo_horas_uteis(timestamptz, numeric) to authenticated, service_role;
grant execute on function public.tarefas_horas_uteis_entre(timestamptz, timestamptz) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 1. Quadros e colunas (cada coluna aponta para um dos 6 status padrão)
-- -----------------------------------------------------------------------------
create table if not exists public.tarefa_quadros (
  id         uuid primary key default gen_random_uuid(),
  sistema    text not null,
  time_id    text not null,
  nome       text not null,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

create table if not exists public.tarefa_colunas (
  id                uuid primary key default gen_random_uuid(),
  quadro_id         uuid not null references public.tarefa_quadros(id),
  nome              text not null,
  status            text not null check (status in ('backlog','todo','doing','waiting','done','cancelled')),
  posicao           int not null default 0,
  limite_cartoes    int check (limite_cartoes is null or limite_cartoes > 0),
  ativo             boolean not null default true
);
create index if not exists tarefa_colunas_quadro_idx on public.tarefa_colunas (quadro_id, posicao);

-- Vários quadros por time e quadros por cargo, departamento e rotina (plano 200,
-- etapa A-03). O Finance tem Contas a Pagar, a Receber e Faturamento no mesmo
-- time; o Estoki, Entrada, Triagem e Saída. Cada coluna continua apontando para 1
-- dos 6 status, então SLA, robôs e pontos valem igual em qualquer quadro.
--   tipo             'time' (padrão) e 'rotina' aparecem para quem é do time_id;
--                    'cargo' só para quem tem o cargo_id; 'departamento' só para
--                    quem é do departamento_id (tarefas_pode_ver_quadro, seção 7)
--   slug             nome curto do quadro na URL (?quadro=<slug>), único por sistema
--   posicao          ordem no seletor do modo Quadro
--   limite_por_pessoa (A-05) teto de cartões em 'doing' por responsável NESTE quadro;
--                    nulo = o quadro não limita por pessoa (o limite pessoal de 3
--                    vale só no quadro pessoal e em "Minhas tarefas", na tela)
alter table public.tarefa_quadros add column if not exists tipo text not null default 'time';
alter table public.tarefa_quadros add column if not exists cargo_id text;
alter table public.tarefa_quadros add column if not exists departamento_id text;
alter table public.tarefa_quadros add column if not exists slug text;
alter table public.tarefa_quadros add column if not exists posicao int not null default 0;
alter table public.tarefa_quadros add column if not exists limite_por_pessoa int;
do $$ begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.tarefa_quadros'::regclass and conname = 'tarefa_quadros_tipo_check') then
    alter table public.tarefa_quadros add constraint tarefa_quadros_tipo_check
      check (tipo in ('time', 'cargo', 'departamento', 'rotina'));
  end if;
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.tarefa_quadros'::regclass and conname = 'tarefa_quadros_alvo_check') then
    alter table public.tarefa_quadros add constraint tarefa_quadros_alvo_check
      check ((tipo <> 'cargo' or cargo_id is not null) and (tipo <> 'departamento' or departamento_id is not null));
  end if;
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.tarefa_quadros'::regclass and conname = 'tarefa_quadros_slug_check') then
    alter table public.tarefa_quadros add constraint tarefa_quadros_slug_check
      check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
  end if;
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.tarefa_quadros'::regclass and conname = 'tarefa_quadros_limite_por_pessoa_check') then
    alter table public.tarefa_quadros add constraint tarefa_quadros_limite_por_pessoa_check
      check (limite_por_pessoa is null or limite_por_pessoa > 0);
  end if;
end $$;
create unique index if not exists tarefa_quadros_slug_uidx on public.tarefa_quadros (sistema, slug) where slug is not null;
create index if not exists tarefa_quadros_sistema_idx on public.tarefa_quadros (sistema, posicao) where ativo;

-- Resultado ao concluir (A-06): 'regra' (padrão) exige para tarefa criada por regra
-- e deixa opcional para a própria; 'sempre' exige de todas; 'nunca' não exige.
alter table public.tarefa_quadros add column if not exists exigir_resultado text not null default 'regra';
do $$ begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.tarefa_quadros'::regclass and conname = 'tarefa_quadros_exigir_resultado_check') then
    alter table public.tarefa_quadros add constraint tarefa_quadros_exigir_resultado_check
      check (exigir_resultado in ('nunca', 'regra', 'sempre'));
  end if;
end $$;

-- Motivos de perda/cancelamento (A-04): lista FECHADA por quadro. quadro_id nulo =
-- lista padrão, usada pelo quadro que não tem lista própria e pela tarefa sem quadro.
-- Nada é apagado: motivo que sai de uso vira ativo = false.
create table if not exists public.tarefa_motivos_cancelamento (
  id         uuid primary key default gen_random_uuid(),
  quadro_id  uuid references public.tarefa_quadros(id),
  motivo     text not null check (length(btrim(motivo)) between 1 and 80),
  posicao    int not null default 0,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);
create unique index if not exists tarefa_motivos_cancelamento_uidx
  on public.tarefa_motivos_cancelamento
  (coalesce(quadro_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(btrim(motivo)));
insert into public.tarefa_motivos_cancelamento (quadro_id, motivo, posicao)
select null, m.motivo, m.posicao
  from (values ('Valor', 0), ('Prazo', 1), ('Atendimento', 2), ('Desistiu', 3)) as m(motivo, posicao)
 where not exists (select 1 from public.tarefa_motivos_cancelamento x
                    where x.quadro_id is null and lower(x.motivo) = lower(m.motivo));

-- -----------------------------------------------------------------------------
-- 2. Regras gatilho → tarefa (§2.3). Dono: o sistema de destino.
-- -----------------------------------------------------------------------------
create table if not exists public.regras_tarefa (
  id                uuid primary key default gen_random_uuid(),
  sistema           text not null,                       -- o sistema dono (destino): 'finance', 'supply', ...
  nome              text not null,
  evento            text not null,                       -- ex.: 'pagamento.solicitado'
  -- lista simples [{campo, op, valor}] sobre `dados` do evento; sem código livre.
  -- op: eq, neq, gt, gte, lt, lte, in, existe
  condicao          jsonb not null default '[]'::jsonb check (jsonb_typeof(condicao) = 'array'),
  tipo              text not null,                       -- ex.: 'pagar_fornecedor'
  titulo_modelo     text not null,                       -- com marcadores {campo}
  descricao_modelo  text,
  time_id           text not null,
  quadro_id         uuid references public.tarefa_quadros(id),
  coluna_id         uuid references public.tarefa_colunas(id),
  -- {"tipo":"fixo","colaborador_id":...} | {"tipo":"campo","campo":"..."};
  -- papel/rodízio/carteira/alçada nascem com promo-acessos e Singu (tarefa fica na fila do time).
  responsavel       jsonb not null default '{"tipo":"fila"}'::jsonb,
  sla_horas_uteis   numeric check (sla_horas_uteis is null or sla_horas_uteis > 0),
  prazo_campo       text,                                -- campo de `dados` com o prazo (ISO)
  checklist_modelo  jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist_modelo) = 'array'),
  -- chave de negócio: modelo com marcadores (ex.: '{compra_id}:{parcela}'); sem ela, o evento_id.
  chave_negocio     text,
  conclusao         text not null default 'manual' check (conclusao in ('manual','por_evento','no_dono')),
  evento_conclusao  text,                                -- ex.: 'pagamento.efetuado'
  prioridade        text not null default 'medium' check (prioridade in ('low','medium','high','urgent')),
  campos_travados   text[] not null default '{}',
  ativa             boolean not null default true,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),
  check (conclusao <> 'por_evento' or evento_conclusao is not null),
  -- fechar por evento precisa achar a MESMA tarefa no 2º evento: só pela chave de negócio.
  check (evento_conclusao is null or chave_negocio is not null)
);
create index if not exists regras_tarefa_evento_idx on public.regras_tarefa (evento) where ativa;
create index if not exists regras_tarefa_conclusao_idx on public.regras_tarefa (evento_conclusao) where ativa;

-- -----------------------------------------------------------------------------
-- 3. A tarefa (§2.2)
-- -----------------------------------------------------------------------------
create table if not exists public.tarefas (
  id                  uuid primary key default gen_random_uuid(),
  sistema             text not null,
  tipo                text not null default 'avulsa',
  titulo              text not null check (length(btrim(titulo)) > 0),
  descricao           text,
  responsavel_id      uuid,                             -- colaborador do DP V3
  time_id             text,
  criado_por_id       uuid,                             -- null = criada por regra
  quadro_id           uuid references public.tarefa_quadros(id),
  coluna_id           uuid references public.tarefa_colunas(id),
  posicao             int not null default 0,
  status              text not null default 'todo'
                      check (status in ('backlog','todo','doing','waiting','done','cancelled')),
  motivo_espera       text,
  prioridade          text not null default 'medium' check (prioridade in ('low','medium','high','urgent')),
  etiquetas           text[] not null default '{}',
  prazo               timestamptz,
  sla_horas_uteis     numeric,
  lembrar_em          timestamptz,
  avisado_em          timestamptz,
  inicio_previsto     timestamptz,
  fim_previsto        timestamptz,
  recurso_id          uuid,
  origem_evento       text,
  origem_evento_id    uuid,
  ref_tipo            text,
  ref_id              uuid,
  pedido_id           uuid,
  item_id             uuid,
  os_id               uuid,
  compra_id           uuid,
  regra_id            uuid references public.regras_tarefa(id),
  tarefa_mae_sistema  text,
  tarefa_mae_id       uuid,
  conclusao           text not null default 'manual' check (conclusao in ('manual','por_evento','no_dono')),
  evento_conclusao    text,
  campos_travados     text[] not null default '{}',
  versao              bigint not null default 1,
  chave_idempotencia  text,
  motivo_cancelamento text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  iniciada_em         timestamptz,
  concluida_em        timestamptz,
  status_mudou_em     timestamptz not null default now(),
  check (status <> 'waiting' or length(btrim(coalesce(motivo_espera, ''))) > 0),
  check (fim_previsto is null or inicio_previsto is null or fim_previsto >= inicio_previsto)
);
-- Trava 2 contra duplicata: um fato de negócio = uma tarefa por regra.
create unique index if not exists tarefas_chave_idempotencia_uidx
  on public.tarefas (chave_idempotencia) where chave_idempotencia is not null;
create index if not exists tarefas_responsavel_idx on public.tarefas (responsavel_id, status);
create index if not exists tarefas_time_fila_idx on public.tarefas (time_id, status) where responsavel_id is null;
create index if not exists tarefas_quadro_idx on public.tarefas (quadro_id, coluna_id, posicao);
create index if not exists tarefas_regra_idx on public.tarefas (regra_id);
-- Prazo +-infinity nao tem medida de atraso e o app grava prazo pela API (0.15.0).
-- not valid: linha antiga nao barra a reaplicacao; toda gravacao nova e conferida.
do $$ begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.tarefas'::regclass and conname = 'tarefas_prazo_finito') then
    alter table public.tarefas add constraint tarefas_prazo_finito
      check (prazo is null or isfinite(prazo)) not valid;
  end if;
end $$;
-- A-05: a regra que tentou pôr o cartão numa coluna CHEIA cria a tarefa mesmo
-- assim (o fato não se perde e o remetente não reenvia para sempre), mas fora
-- da coluna: coluna_id fica nulo e coluna_retida_id guarda a coluna pedida.
alter table public.tarefas add column if not exists coluna_retida_id uuid references public.tarefa_colunas(id);
-- A-06: resultado ao concluir (o quadro diz se é obrigatório), estimativa e tempo
-- gasto (cronômetro iniciar/pausar, gravado no histórico; não mexe em pontos).
alter table public.tarefas add column if not exists resultado text;
alter table public.tarefas add column if not exists estimativa_minutos int;
alter table public.tarefas add column if not exists tempo_gasto_minutos int not null default 0;
alter table public.tarefas add column if not exists cronometro_iniciado_em timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.tarefas'::regclass and conname = 'tarefas_tempo_check') then
    alter table public.tarefas add constraint tarefas_tempo_check
      check ((estimativa_minutos is null or estimativa_minutos > 0) and tempo_gasto_minutos >= 0
             and (resultado is null or length(resultado) <= 4000));
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 4. Tabelas ao lado
-- -----------------------------------------------------------------------------
create table if not exists public.tarefa_checklist (
  id           uuid primary key default gen_random_uuid(),
  tarefa_id    uuid not null references public.tarefas(id),
  item         text not null,
  obrigatorio  boolean not null default false,
  posicao      int not null default 0,
  feito        boolean not null default false,
  feito_por_id uuid,
  feito_em     timestamptz
);
create index if not exists tarefa_checklist_tarefa_idx on public.tarefa_checklist (tarefa_id, posicao);

create table if not exists public.tarefa_comentarios (
  id         uuid primary key default gen_random_uuid(),
  tarefa_id  uuid not null references public.tarefas(id),
  autor_id   uuid not null,                              -- colaborador do DP V3
  texto      text not null check (length(btrim(texto)) > 0),
  mencoes    uuid[] not null default '{}',
  criado_em  timestamptz not null default now()
);
create index if not exists tarefa_comentarios_tarefa_idx on public.tarefa_comentarios (tarefa_id, criado_em);

create table if not exists public.tarefa_anexos (
  id              uuid primary key default gen_random_uuid(),
  tarefa_id       uuid not null references public.tarefas(id),
  caminho         text not null,                         -- Storage do sistema dono
  tipo            text,
  hash_sha256     text,
  enviado_por_id  uuid not null,
  criado_em       timestamptz not null default now()
);
create index if not exists tarefa_anexos_tarefa_idx on public.tarefa_anexos (tarefa_id);
-- A-06: anexo com nome, tamanho (até 25 MB) e SHA-256 conferidos. not valid: linha
-- antiga não barra a reaplicação; todo anexo novo passa pela conferência.
alter table public.tarefa_anexos add column if not exists nome text;
alter table public.tarefa_anexos add column if not exists tamanho_bytes bigint;
do $$ begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.tarefa_anexos'::regclass and conname = 'tarefa_anexos_arquivo_check') then
    alter table public.tarefa_anexos add constraint tarefa_anexos_arquivo_check
      check (tamanho_bytes between 1 and 26214400
             and hash_sha256 ~ '^[0-9a-f]{64}$'
             and length(btrim(coalesce(nome, ''))) between 1 and 255
             and caminho like tarefa_id::text || '/%') not valid;
  end if;
end $$;

-- Histórico e fila de saída (para o "Minhas tarefas" do Zapp, §2.4), em ordem por `seq`.
create table if not exists public.tarefa_eventos (
  seq        bigint generated always as identity primary key,
  tarefa_id  uuid not null references public.tarefas(id),
  tipo       text not null,                              -- tarefa.criada | tarefa.atualizada | tarefa.concluida | ...
  versao     bigint not null,
  autor_id   uuid,                                       -- null = regra/evento
  dados      jsonb not null default '{}'::jsonb,
  criado_em  timestamptz not null default now()
);
create index if not exists tarefa_eventos_tarefa_idx on public.tarefa_eventos (tarefa_id, seq);

-- Trava 1 contra duplicata: cada evento recebido uma vez só.
create table if not exists public.tarefa_inbox (
  evento_id      uuid primary key,
  tipo           text not null,
  origem         text,
  dados          jsonb not null default '{}'::jsonb,
  recebido_em    timestamptz not null default now(),
  processado_em  timestamptz,
  resultado      jsonb
);

-- -----------------------------------------------------------------------------
-- 5. Gatilhos da tarefa: carimbos, versão, histórico e a trava de conclusão
-- -----------------------------------------------------------------------------
create or replace function public.tarefas_antes_de_gravar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- A coerência coluna × quadro × status (A-02) e os limites (A-05) moram em
  -- tarefas_conferir_coluna (abaixo), que lê a configuração como dono: a coluna
  -- de um quadro que a pessoa não vê (A-03) não pode virar "incoerente" só por isso.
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
$$;

-- Ponte para a outbox do kit de eventos (0.15.0): a mudanca de status vira evento
-- para quem pontua (Task_Gifts_V2, direto do dono) e para o Zapp, na MESMA
-- transacao da mudanca (padrao outbox). Contratos: tarefa.concluida v2,
-- tarefa.cancelada v2 e tarefa.reaberta v1 (contratos/eventos/).
--   - status sai de done/cancelled         -> tarefa.reaberta (v1)
--   - status vai para done/cancelled      -> tarefa.concluida | tarefa.cancelada (v2)
-- Troca direta entre done e cancelled publica as DUAS (reaberta e o novo final),
-- com o mesmo versao_dono: quem pontuou o final anterior estorna antes do novo.
-- Chave de negocio tarefa:{id}:v{versao}: reabrir e concluir de novo e fato NOVO.
-- O atraso e medido contra o prazo de ANTES do update (p_prazo_anterior): mudar o
-- prazo no mesmo update que conclui nao zera o atraso. Prazo sem medida (janela
-- longe demais) sai sem atraso_horas_uteis em vez de travar a conclusao.
-- Sem o kit (ou com o kit antigo, sem p_versao) nao publica nada e devolve null:
-- o sistema segue so com o historico local, como antes. Tarefa que ja NASCE
-- done/cancelled nao publica (o carimbo concluida_em so existe no UPDATE).
-- Origem da tarefa para quem pontua (0.15.1). Tarefa que a pessoa cria para si
-- mesma ('propria') nao da ponto nem penalidade no Task Gifts.
--   regra     -> nasceu de regra (regra_id) ou sem criador (criado_por_id null)
--   propria   -> criado_por_id = responsavel_id (no momento do evento)
--   atribuida -> criada por uma pessoa para outra (ou para a fila do time)
create or replace function public.tarefas_origem(p_regra_id uuid, p_criado_por_id uuid, p_responsavel_id uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_regra_id is not null or p_criado_por_id is null then 'regra'
    when p_criado_por_id = p_responsavel_id then 'propria'
    else 'atribuida'
  end
$$;

create or replace function public.tarefas_publicar_ponte(
  t public.tarefas,
  p_status_anterior text,
  p_prazo_anterior timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base   jsonb;
  v_ids    jsonb;
  v_chave  text;
  v_prazo  timestamptz;
  v_atraso numeric;
  v_id     uuid;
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
$$;
revoke all on function public.tarefas_publicar_ponte(public.tarefas, text, timestamptz) from public, anon, authenticated;

-- Histórico gravado como dono (o app não escreve em tarefa_eventos direto).
create or replace function public.tarefas_registrar_evento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.tarefas_registrar_evento() from public, anon, authenticated;

drop trigger if exists tarefas_antes_de_gravar on public.tarefas;
create trigger tarefas_antes_de_gravar before insert or update on public.tarefas
  for each row execute function public.tarefas_antes_de_gravar();
drop trigger if exists tarefas_registrar_evento on public.tarefas;
create trigger tarefas_registrar_evento after insert or update on public.tarefas
  for each row execute function public.tarefas_registrar_evento();

-- Item obrigatório pendente impede concluir.
create or replace function public.tarefas_conferir_checklist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.tarefas_conferir_checklist() from public, anon, authenticated;
drop trigger if exists tarefas_conferir_checklist on public.tarefas;
create trigger tarefas_conferir_checklist before update on public.tarefas
  for each row execute function public.tarefas_conferir_checklist();

-- Fechamento (A-04 e A-06), na tela, na API, na regra e no robô:
--   - cancelar exige motivo da lista FECHADA do quadro (a própria, ou a padrão
--     quando o quadro não tem lista ou a tarefa não tem quadro):
--     motivo_cancelamento_obrigatorio (vazio) / motivo_cancelamento_invalido (fora da lista).
--     O motivo é gravado com a grafia da lista. Reabrir limpa o motivo.
--   - concluir exige resultado quando o quadro manda (exigir_resultado; padrão
--     'regra' = tarefa de regra exige, a própria não): resultado_obrigatorio.
--     Conclusão pelo evento grava o resultado sozinha (tarefas_processar_evento).
--   - concluir ou cancelar pausa o cronômetro e soma o tempo.
-- SECURITY DEFINER para ler a lista e o quadro que a RLS pode esconder de quem fecha.
create or replace function public.tarefas_conferir_fechamento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.tarefas_conferir_fechamento() from public, anon, authenticated;
drop trigger if exists tarefas_conferir_fechamento on public.tarefas;
create trigger tarefas_conferir_fechamento before insert or update on public.tarefas
  for each row execute function public.tarefas_conferir_fechamento();

-- Coluna da tarefa: reposição, coerência (A-02) e limites (A-05), na tela, na API,
-- na regra e no robô. SECURITY DEFINER porque conta cartões que a RLS esconde de
-- quem move (a coluna enche com cartões de todo o time) e lê a configuração de
-- quadros que a pessoa não vê. É função de gatilho: o Postgres não deixa chamá-la
-- fora do gatilho, então quem chega aqui já passou pela RLS da própria tarefa.
--   1. reposição: UPDATE que muda só o status (concluir pela lista, a API, a regra
--      que fecha por evento) leva o cartão para a 1ª coluna ativa do MESMO quadro
--      com o status novo; sem coluna assim, o cartão sai da coluna (coluna_id nulo).
--   2. coerência: a coluna tem o status da tarefa e é do quadro dela (coluna_incoerente).
--   3. coluna_cheia: entrar (INSERT ou troca de coluna_id) numa coluna com
--      limite_cartoes que já tem esse número de cartões. Coluna de done/cancelled
--      não enche (é histórico). Reordenar dentro da coluna não conta.
--   4. limite_por_pessoa: o quadro com limite_por_pessoa recusa o responsável que
--      PUXA (UPDATE para 'doing', troca de responsável ou de quadro) o cartão a mais
--      em 'doing' NAQUELE quadro. A tarefa que a regra já cria em 'doing' não é
--      barrada: quem puxa trabalho é a pessoa, não o evento.
-- As contagens rodam com trava de transação por coluna e por (quadro, pessoa):
-- dois cartões entrando ao mesmo tempo não passam juntos pelo último lugar.
create or replace function public.tarefas_conferir_coluna()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.tarefas_conferir_coluna() from public, anon, authenticated;
drop trigger if exists tarefas_conferir_coluna on public.tarefas;
create trigger tarefas_conferir_coluna before insert or update on public.tarefas
  for each row execute function public.tarefas_conferir_coluna();

-- -----------------------------------------------------------------------------
-- 5.1 Penalidade diaria por atraso (0.15.0): tarefa.atrasada v1
-- -----------------------------------------------------------------------------
-- Uma vez por dia UTIL, cada tarefa aberta (status fora de done/cancelled) com
-- prazo vencido vira um evento tarefa.atrasada para quem pontua tirar pontos
-- naquele dia. Fim de semana e feriado do espelho nao publicam nada.
--   chave  tarefa:{id}:atraso:{AAAA-MM-DD}  -> rodar 2x no mesmo dia nao duplica
--   dia                 00:00 (America/Sao_Paulo) do dia apurado
--   dias_uteis_atraso   dias uteis D, ate o dia apurado inclusive, cuja abertura
--                       (D 08:00) ja e depois do prazo. Sobe 1 por dia util e so
--                       publica quando da 1 ou mais: prazo vencido antes das 08:00
--                       conta o proprio dia; vencido depois das 08:00 (mesmo antes
--                       da hora da varredura) so comeca no dia util seguinte, com 1.
--   atraso_horas_uteis  tarefas_horas_uteis_entre(prazo, p_agora), 2 casas
-- Devolve quantos eventos NOVOS publicou. Sem o kit de eventos, ou sem destino
-- ativo que assine tarefa.atrasada, devolve 0. Cada tarefa e apurada no proprio
-- bloco: uma linha que falha (ex.: prazo longe demais) e pulada com aviso e nao
-- derruba a penalidade das outras.
create or replace function public.tarefas_varrer_atrasos(p_agora timestamptz default now())
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_fuso  constant text := 'America/Sao_Paulo';
  c_abre  constant interval := interval '8 hours';   -- 08:00
  v_hoje  date;
  v_dia   timestamptz;
  v_chave text;
  v_dias  int;
  v_horas numeric;
  v_id    uuid;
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
      if v_id is not null then
        v_n := v_n + 1;
      end if;
    exception when others then
      raise warning 'promo-tarefas: atraso da tarefa % nao publicado: %', t.id, sqlerrm;
    end;
  end loop;
  return v_n;
end;
$$;
revoke all on function public.tarefas_varrer_atrasos(timestamptz) from public, anon, authenticated;
grant execute on function public.tarefas_varrer_atrasos(timestamptz) to service_role;

-- Agenda: 11:15 UTC de seg a sex = 08:15 em Brasilia, logo depois da abertura do
-- expediente (feriado a propria funcao pula). So se o pg_cron existir; sem ele,
-- nada e agendado e quem quiser chama tarefas_varrer_atrasos() por outro cron.
-- cron.schedule com nome substitui o job de mesmo nome (reaplicavel).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('promo-tarefas-varrer-atrasos', '15 11 * * 1-5', 'select public.tarefas_varrer_atrasos()');
  end if;
exception when others then
  raise warning 'promo-tarefas: varredura de atrasos nao agendada no pg_cron: %', sqlerrm;
end $$;

-- -----------------------------------------------------------------------------
-- 6. Funções de regra (puras) e o processamento do evento
-- -----------------------------------------------------------------------------
-- Valor de `dados` por caminho com pontos ('fornecedor.nome').
create or replace function public.tarefas_valor(p_dados jsonb, p_campo text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select p_dados #> string_to_array(p_campo, '.')
$$;

-- Troca {campo} pelo valor em `dados` (texto); marcador sem valor vira vazio.
create or replace function public.tarefas_preencher_modelo(p_modelo text, p_dados jsonb)
returns text
language plpgsql
immutable
set search_path = ''
as $$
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
$$;

-- Condição da regra: todas as linhas precisam valer (E lógico).
create or replace function public.tarefas_avaliar_condicao(p_condicao jsonb, p_dados jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  c jsonb;
  v jsonb;
  esperado jsonb;
  op text;
begin
  for c in select * from jsonb_array_elements(coalesce(p_condicao, '[]'::jsonb)) loop
    op := c->>'op';
    v := public.tarefas_valor(p_dados, c->>'campo');
    esperado := c->'valor';
    if op = 'existe' then
      if v is null or v = 'null'::jsonb then return false; end if;
      continue;
    end if;
    if v is null or v = 'null'::jsonb then return false; end if;
    if op = 'eq' then
      if v <> esperado then return false; end if;
    elsif op = 'neq' then
      if v = esperado then return false; end if;
    elsif op = 'in' then
      if not (jsonb_typeof(esperado) = 'array' and esperado @> jsonb_build_array(v)) then return false; end if;
    elsif op in ('gt', 'gte', 'lt', 'lte') then
      if jsonb_typeof(v) <> 'number' or jsonb_typeof(esperado) <> 'number' then return false; end if;
      if (op = 'gt'  and not (v::numeric >  esperado::numeric))
      or (op = 'gte' and not (v::numeric >= esperado::numeric))
      or (op = 'lt'  and not (v::numeric <  esperado::numeric))
      or (op = 'lte' and not (v::numeric <= esperado::numeric)) then
        return false;
      end if;
    else
      raise exception 'operador de condição desconhecido: %', op using errcode = '22023';
    end if;
  end loop;
  return true;
end;
$$;

-- Recebe um evento da malha e cria/conclui tarefas pelas regras ativas.
-- Chamada só pela edge `tarefas-inbox` (service_role), depois de conferir a assinatura.
create or replace function public.tarefas_processar_evento(
  p_evento_id uuid,
  p_tipo text,
  p_origem text,
  p_dados jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.regras_tarefa%rowtype;
  v_chave text;
  v_id uuid;
  v_resp uuid;
  v_prazo timestamptz;
  v_criadas uuid[] := '{}';
  v_concluidas uuid[] := '{}';
  v_retidas jsonb := '[]'::jsonb;
  v_coluna uuid;
  v_retida uuid;
  v_hint text;
  v_resultado jsonb;
begin
  if p_evento_id is null or coalesce(btrim(p_tipo), '') = '' then
    raise exception 'evento sem evento_id ou tipo' using errcode = '22023';
  end if;

  -- Trava 1: o mesmo evento_id só entra uma vez (repetido = nada a fazer).
  insert into public.tarefa_inbox (evento_id, tipo, origem, dados)
  values (p_evento_id, p_tipo, p_origem, coalesce(p_dados, '{}'::jsonb))
  on conflict (evento_id) do nothing;
  if not found then
    return jsonb_build_object('repetido', true, 'criadas', '[]'::jsonb, 'concluidas', '[]'::jsonb);
  end if;

  -- Espelho do calendário do DP V3 (DD-89): o mesmo caminho assinado do inbox,
  -- com a trava 1 acima garantindo que o evento repetido não aplica duas vezes.
  if p_tipo in ('calendario.feriado.criado', 'calendario.feriado.removido') then
    if nullif(p_dados->>'data', '') is null then
      raise exception 'calendario_feriado_sem_data' using errcode = '22023';
    end if;
    if p_tipo = 'calendario.feriado.criado' then
      insert into public.tarefa_feriados (data, nome, origem)
      values ((p_dados->>'data')::date, nullif(p_dados->>'nome', ''), nullif(p_dados->>'origem', ''))
      on conflict (data) do update
        set nome = excluded.nome, origem = excluded.origem, atualizado_em = now();
    else
      delete from public.tarefa_feriados where data = (p_dados->>'data')::date;
    end if;
  end if;

  -- Criar
  for r in select * from public.regras_tarefa where ativa and evento = p_tipo order by criado_em, id loop
    continue when not public.tarefas_avaliar_condicao(r.condicao, p_dados);
    v_chave := r.id::text || ':' || coalesce(nullif(public.tarefas_preencher_modelo(r.chave_negocio, p_dados), ''), p_evento_id::text);
    v_resp := case r.responsavel->>'tipo'
                when 'fixo'  then nullif(r.responsavel->>'colaborador_id', '')::uuid
                when 'campo' then nullif(public.tarefas_valor(p_dados, r.responsavel->>'campo') #>> '{}', '')::uuid
                else null                                   -- fila do time
              end;
    -- Prazo: data pronta no evento vence; senão, SLA da regra em horas úteis
    -- (RB-005 · DD-89, §0.1). Antes desta linha a tarefa nascia sem prazo e sem SLA.
    v_prazo := case
                 when r.prazo_campo is not null
                   then nullif(public.tarefas_valor(p_dados, r.prazo_campo) #>> '{}', '')::timestamptz
                 when r.sla_horas_uteis is not null
                   then public.tarefas_prazo_horas_uteis(now(), r.sla_horas_uteis)
                 else null
               end;

    -- Trava 2: mesma chave de negócio por regra = mesma tarefa.
    -- A-05: coluna cheia não perde o fato nem trava o remetente: a tarefa nasce
    -- fora da coluna (coluna_id nulo, coluna_retida_id = a pedida) e entra em `retidas`.
    v_coluna := r.coluna_id;
    v_retida := null;
    loop
      begin
        insert into public.tarefas (
          sistema, tipo, titulo, descricao, responsavel_id, time_id, quadro_id, coluna_id, coluna_retida_id,
          status, prioridade, prazo, sla_horas_uteis, origem_evento, origem_evento_id,
          ref_tipo, ref_id, pedido_id, item_id, os_id, compra_id,
          regra_id, conclusao, evento_conclusao, campos_travados, chave_idempotencia
        ) values (
          r.sistema, r.tipo,
          public.tarefas_preencher_modelo(r.titulo_modelo, p_dados),
          public.tarefas_preencher_modelo(r.descricao_modelo, p_dados),
          v_resp, r.time_id, r.quadro_id, v_coluna, v_retida,
          coalesce((select c.status from public.tarefa_colunas c where c.id = r.coluna_id), 'todo'),
          r.prioridade, v_prazo, r.sla_horas_uteis, p_tipo, p_evento_id,
          p_dados->>'ref_tipo',
          nullif(p_dados->>'ref_id', '')::uuid, nullif(p_dados->>'pedido_id', '')::uuid,
          nullif(p_dados->>'item_id', '')::uuid, nullif(p_dados->>'os_id', '')::uuid,
          nullif(p_dados->>'compra_id', '')::uuid,
          r.id, r.conclusao, r.evento_conclusao, r.campos_travados, v_chave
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
    end if;
  end loop;

  -- Concluir (trava 3: tarefa já concluída ignora o evento repetido do mesmo fato).
  perform set_config('promo_tarefas.via_evento', 'sim', true);
  for r in select * from public.regras_tarefa where ativa and evento_conclusao = p_tipo loop
    v_chave := nullif(public.tarefas_preencher_modelo(r.chave_negocio, p_dados), '');
    continue when v_chave is null;
    v_chave := r.id::text || ':' || v_chave;
    for v_id in
      update public.tarefas t
         set status = 'done',
             -- A-06: o fato que fechou a tarefa É o resultado (quem escreveu antes, fica).
             resultado = coalesce(nullif(btrim(t.resultado), ''), 'Concluída pelo evento ' || p_tipo)
       where t.regra_id = r.id
         and t.chave_idempotencia = v_chave
         and t.status not in ('done', 'cancelled')
      returning t.id
    loop
      v_concluidas := v_concluidas || v_id;
    end loop;
  end loop;
  perform set_config('promo_tarefas.via_evento', '', true);

  v_resultado := jsonb_build_object('repetido', false,
                                    'criadas', to_jsonb(v_criadas),
                                    'concluidas', to_jsonb(v_concluidas));
  if jsonb_array_length(v_retidas) > 0 then
    v_resultado := v_resultado || jsonb_build_object('retidas', v_retidas);
  end if;
  update public.tarefa_inbox set processado_em = now(), resultado = v_resultado where evento_id = p_evento_id;
  return v_resultado;
end;
$$;
revoke all on function public.tarefas_processar_evento(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.tarefas_processar_evento(uuid, text, text, jsonb) to service_role;

-- Atualização vinda de fora (edge `tarefas-api`, ex.: "Minhas tarefas" do Zapp, §2.4):
-- confere a versão (quem tem a versão velha perde: 409) e os campos travados.
create or replace function public.tarefas_api_atualizar(
  p_tarefa_id uuid,
  p_versao bigint,
  p_patch jsonb,
  p_autor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.tarefas_api_atualizar(uuid, bigint, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.tarefas_api_atualizar(uuid, bigint, jsonb, uuid) to service_role;

-- Leitura para outro sistema (edge `tarefas-api`): tarefas do colaborador
-- (abertas + fechadas nos últimos 30 dias) e o histórico depois de `p_desde_seq`.
create or replace function public.tarefas_api_listar(p_responsavel_id uuid, p_desde_seq bigint default 0)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.tarefas_api_listar(uuid, bigint) from public, anon, authenticated;
grant execute on function public.tarefas_api_listar(uuid, bigint) to service_role;

-- -----------------------------------------------------------------------------
-- 7. GRANT + RLS + policy (nada de DELETE para o app; anon não vê nada)
-- -----------------------------------------------------------------------------
alter table public.tarefa_quadros     enable row level security;
alter table public.tarefa_colunas     enable row level security;
alter table public.regras_tarefa      enable row level security;
alter table public.tarefas            enable row level security;
alter table public.tarefa_checklist   enable row level security;
alter table public.tarefa_comentarios enable row level security;
alter table public.tarefa_anexos      enable row level security;
alter table public.tarefa_eventos     enable row level security;
alter table public.tarefa_inbox       enable row level security;
alter table public.tarefa_motivos_cancelamento enable row level security;

revoke all on public.tarefa_quadros, public.tarefa_colunas, public.regras_tarefa, public.tarefas,
              public.tarefa_checklist, public.tarefa_comentarios, public.tarefa_anexos,
              public.tarefa_eventos, public.tarefa_inbox
  from anon, authenticated;
grant all on public.tarefa_quadros, public.tarefa_colunas, public.regras_tarefa, public.tarefas,
             public.tarefa_checklist, public.tarefa_comentarios, public.tarefa_anexos,
             public.tarefa_eventos, public.tarefa_inbox
  to service_role;
revoke all on public.tarefa_motivos_cancelamento from anon, authenticated;
grant all on public.tarefa_motivos_cancelamento to service_role;

-- Quem vê o quadro (A-03): 'time' e 'rotina' para quem é do time_id; 'cargo'
-- para quem tem o cargo_id; 'departamento' para quem é do departamento_id. Conta
-- inativa ou vencida não vê nenhum. As colunas seguem o quadro. A visão de outro
-- departamento (diretoria) nasce com o promo-acessos, como em tarefas_pode.
create or replace function public.tarefas_pode_ver_quadro(p_quadro_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case q.tipo
             when 'cargo'        then u.cargo_id is not null and u.cargo_id = q.cargo_id
             when 'departamento' then u.departamento_id is not null and u.departamento_id = q.departamento_id
             else u.departamento_id is not null and u.departamento_id = q.time_id
           end
      from public.tarefa_quadros q
      join public.acesso_usuario u on u.colaborador_id = public.tarefas_meu_colaborador_id()
     where q.id = p_quadro_id), false)
$$;
revoke all on function public.tarefas_pode_ver_quadro(uuid) from public, anon;
grant execute on function public.tarefas_pode_ver_quadro(uuid) to authenticated, service_role;

-- Configuração (quadros, colunas, regras): quadro e coluna, quem vê o quadro (acima);
-- regra, qualquer colaborador ativo. Mudar é do coordenador do time pela ação
-- "Robôs/Configurar" do promo-acessos (por enquanto, TI via service_role).
grant select on public.tarefa_quadros, public.tarefa_colunas, public.regras_tarefa to authenticated;
drop policy if exists tarefa_quadros_ler on public.tarefa_quadros;
create policy tarefa_quadros_ler on public.tarefa_quadros
  for select to authenticated using (public.tarefas_pode_ver_quadro(id));
drop policy if exists tarefa_colunas_ler on public.tarefa_colunas;
create policy tarefa_colunas_ler on public.tarefa_colunas
  for select to authenticated using (public.tarefas_pode_ver_quadro(quadro_id));
-- Motivos (A-04): a lista padrão para qualquer colaborador ativo; a do quadro, para
-- quem vê o quadro. Mudar a lista é configuração (TI via service_role, depois o
-- coordenador pelo promo-acessos).
grant select on public.tarefa_motivos_cancelamento to authenticated;
drop policy if exists tarefa_motivos_cancelamento_ler on public.tarefa_motivos_cancelamento;
create policy tarefa_motivos_cancelamento_ler on public.tarefa_motivos_cancelamento
  for select to authenticated
  using (case when quadro_id is null then public.tarefas_meu_colaborador_id() is not null
              else public.tarefas_pode_ver_quadro(quadro_id) end);
drop policy if exists regras_tarefa_ler on public.regras_tarefa;
create policy regras_tarefa_ler on public.regras_tarefa
  for select to authenticated using (public.tarefas_meu_colaborador_id() is not null);

-- Tarefas: o app grava só as colunas de trabalho; origem, regra, conclusão,
-- travas e versão são da regra/gatilho. A chave idempotente da tela (duplo envio
-- do "+") entra só no espaço `tela:<criado_por_id>:` (policy abaixo): a chave de
-- regra é `<regra_id>:<chave de negócio>` e a tela não consegue ocupá-la.
grant select on public.tarefas to authenticated;
grant insert (sistema, tipo, titulo, descricao, responsavel_id, time_id, criado_por_id, quadro_id, coluna_id,
              posicao, status, motivo_espera, prioridade, etiquetas, prazo, lembrar_em, inicio_previsto,
              fim_previsto, recurso_id, ref_tipo, ref_id, pedido_id, item_id, os_id, compra_id,
              estimativa_minutos, chave_idempotencia)
  on public.tarefas to authenticated;
drop policy if exists tarefas_ler on public.tarefas;
create policy tarefas_ler on public.tarefas
  for select to authenticated
  using (public.tarefas_pode('ler', responsavel_id, criado_por_id, time_id));
drop policy if exists tarefas_criar on public.tarefas;
create policy tarefas_criar on public.tarefas
  for insert to authenticated
  with check (
    criado_por_id = public.tarefas_meu_colaborador_id()
    and regra_id is null and conclusao = 'manual'
    and (chave_idempotencia is null
         or starts_with(chave_idempotencia, 'tela:' || criado_por_id::text || ':'))
  );
drop policy if exists tarefas_editar on public.tarefas;
create policy tarefas_editar on public.tarefas
  for update to authenticated
  using (public.tarefas_pode('editar', responsavel_id, criado_por_id, time_id))
  with check (public.tarefas_pode('editar', responsavel_id, criado_por_id, time_id));

grant update (titulo, descricao, responsavel_id, quadro_id, coluna_id, posicao, status, motivo_espera,
              prioridade, etiquetas, prazo, lembrar_em, avisado_em, inicio_previsto, fim_previsto,
              recurso_id, motivo_cancelamento, resultado, estimativa_minutos)
  on public.tarefas to authenticated;

-- Checklist, comentários e anexos seguem a tarefa.
create or replace function public.tarefas_pode_na_tarefa(p_acao text, p_tarefa_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select public.tarefas_pode(p_acao, t.responsavel_id, t.criado_por_id, t.time_id)
      from public.tarefas t where t.id = p_tarefa_id), false)
$$;
revoke all on function public.tarefas_pode_na_tarefa(text, uuid) from public, anon;
grant execute on function public.tarefas_pode_na_tarefa(text, uuid) to authenticated, service_role;

grant select, insert on public.tarefa_checklist to authenticated;
grant update (feito, feito_por_id, feito_em, item, posicao) on public.tarefa_checklist to authenticated;
drop policy if exists tarefa_checklist_ler on public.tarefa_checklist;
create policy tarefa_checklist_ler on public.tarefa_checklist
  for select to authenticated using (public.tarefas_pode_na_tarefa('ler', tarefa_id));
drop policy if exists tarefa_checklist_criar on public.tarefa_checklist;
create policy tarefa_checklist_criar on public.tarefa_checklist
  for insert to authenticated with check (public.tarefas_pode_na_tarefa('editar', tarefa_id));
drop policy if exists tarefa_checklist_editar on public.tarefa_checklist;
create policy tarefa_checklist_editar on public.tarefa_checklist
  for update to authenticated
  using (public.tarefas_pode_na_tarefa('editar', tarefa_id))
  with check (public.tarefas_pode_na_tarefa('editar', tarefa_id)
              and (feito_por_id is null or feito_por_id = public.tarefas_meu_colaborador_id()));

grant select, insert on public.tarefa_comentarios to authenticated;
drop policy if exists tarefa_comentarios_ler on public.tarefa_comentarios;
create policy tarefa_comentarios_ler on public.tarefa_comentarios
  for select to authenticated using (public.tarefas_pode_na_tarefa('ler', tarefa_id));
drop policy if exists tarefa_comentarios_criar on public.tarefa_comentarios;
create policy tarefa_comentarios_criar on public.tarefa_comentarios
  for insert to authenticated
  with check (autor_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_tarefa('comentar', tarefa_id));

grant select, insert on public.tarefa_anexos to authenticated;
drop policy if exists tarefa_anexos_ler on public.tarefa_anexos;
create policy tarefa_anexos_ler on public.tarefa_anexos
  for select to authenticated using (public.tarefas_pode_na_tarefa('ler', tarefa_id));
drop policy if exists tarefa_anexos_criar on public.tarefa_anexos;
create policy tarefa_anexos_criar on public.tarefa_anexos
  for insert to authenticated
  with check (enviado_por_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_tarefa('editar', tarefa_id));

-- Cronômetro (A-06): iniciar, pausar e lançar minutos à mão. Tempo gasto só muda
-- por aqui (o app não tem GRANT na coluna); cada passo entra no histórico pelo
-- gatilho (dados.cronometro / tempo_gasto_minutos). Não mexe em pontos.
create or replace function public.tarefas_cronometro(p_tarefa_id uuid, p_acao text, p_minutos int default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
$$;
revoke all on function public.tarefas_cronometro(uuid, text, int) from public, anon;
grant execute on function public.tarefas_cronometro(uuid, text, int) to authenticated, service_role;

-- Anexos no Storage (A-06): bucket privado `tarefas-anexos`, até 25 MB, caminho
-- `<tarefa_id>/<sha256>-<nome>`. Lê quem vê a tarefa; envia quem edita; ninguém
-- troca nem apaga pelo app (sem policy de update/delete). Só onde há Storage.
create or replace function public.tarefas_pode_no_anexo(p_acao text, p_caminho text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_caminho ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$'
              then public.tarefas_pode_na_tarefa(p_acao, split_part(p_caminho, '/', 1)::uuid)
              else false end
$$;
revoke all on function public.tarefas_pode_no_anexo(text, text) from public, anon;
grant execute on function public.tarefas_pode_no_anexo(text, text) to authenticated, service_role;
do $$ begin
  if to_regclass('storage.objects') is not null then
    execute $q$insert into storage.buckets (id, name, public, file_size_limit)
               values ('tarefas-anexos', 'tarefas-anexos', false, 26214400)
               on conflict (id) do update set public = false, file_size_limit = 26214400$q$;
    execute 'drop policy if exists tarefas_anexos_ler on storage.objects';
    execute $q$create policy tarefas_anexos_ler on storage.objects for select to authenticated
               using (bucket_id = 'tarefas-anexos' and public.tarefas_pode_no_anexo('ler', name))$q$;
    execute 'drop policy if exists tarefas_anexos_enviar on storage.objects';
    execute $q$create policy tarefas_anexos_enviar on storage.objects for insert to authenticated
               with check (bucket_id = 'tarefas-anexos' and public.tarefas_pode_no_anexo('editar', name))$q$;
  end if;
end $$;

-- Histórico: só leitura para quem vê a tarefa (escrita pelo gatilho).
grant select on public.tarefa_eventos to authenticated;
drop policy if exists tarefa_eventos_ler on public.tarefa_eventos;
create policy tarefa_eventos_ler on public.tarefa_eventos
  for select to authenticated using (public.tarefas_pode_na_tarefa('ler', tarefa_id));

-- tarefa_inbox: sem policy para authenticated/anon (só service_role, que ignora RLS).
