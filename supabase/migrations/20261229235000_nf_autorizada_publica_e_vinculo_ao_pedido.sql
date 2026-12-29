-- E272: o Finance publica nf.autorizada para o kit (tarefas, Estoki, Loggi).
--
-- Lacuna medida em producao (bwwbeyolnnzppeuhgkcd, 29/12/2026): a tabela
-- public.notas_fiscais tem 3 NFs com status 'autorizada' e NENHUM gatilho publica
-- o evento; o contrato nf.autorizada@1 existe no kit 0.23.0 mas nunca sai do Finance.
-- Sem ele a tarefa "Faturar e emitir NF" (R-28) nunca fecha e a expedicao nao anda (R-29).
-- Tambem nao existia vinculo entre NF e pedido do Champions, que o contrato exige
-- (champions_pedido_id) para as tarefas levarem o numero do pedido.
--
-- Nada e removido: so CREATE TABLE/ADD COLUMN/GRANT/policy.
-- Volta (arquivo proprio em supabase/volta/, fora das migrations):
--   supabase/volta/20261229235000_nf_autorizada_publica_e_vinculo_ao_pedido.volta.sql

-- 1. Vinculo NF <-> pedido do Champions (o contrato exige champions_pedido_id).
create table if not exists public.nota_fiscal_pedidos (
  id                     uuid primary key default gen_random_uuid(),
  nota_fiscal_id         uuid not null references public.notas_fiscais(id) on delete cascade,
  champions_pedido_id    text not null,
  remessa_id             text,
  pedido_numero          text,
  despacho_limite        date,
  evento_id              uuid,
  criado_em              timestamptz not null default now(),
  constraint nota_fiscal_pedidos_unico unique (nota_fiscal_id, champions_pedido_id)
);

comment on table public.nota_fiscal_pedidos is
  'Amarra a NF ao pedido do Champions. O contrato nf.autorizada@1 leva champions_pedido_id e remessa_id daqui; sem o vinculo a tarefa de faturar daquela remessa nao fecha sozinha.';

comment on column public.nota_fiscal_pedidos.evento_id is
  'Evento nf.autorizada ja publicado para ESTE vinculo. A chave unica e o pedido: duas NFs (ou dois pedidos na mesma chave) nao se bloqueiam.';

create index if not exists nota_fiscal_pedidos_pedido_idx
  on public.nota_fiscal_pedidos (champions_pedido_id);

alter table public.nota_fiscal_pedidos enable row level security;

drop policy if exists nota_fiscal_pedidos_da_empresa on public.nota_fiscal_pedidos;
create policy nota_fiscal_pedidos_da_empresa on public.nota_fiscal_pedidos
  for select to authenticated
  using (
    exists (
      select 1 from public.notas_fiscais n
       where n.id = nota_fiscal_id
         and public.empresa_acessivel(n.empresa_id)
    )
  );

revoke all on public.nota_fiscal_pedidos from public, anon, authenticated;
grant select on public.nota_fiscal_pedidos to authenticated;
grant all on public.nota_fiscal_pedidos to service_role;

-- 2. Marca de "ja anunciei esta NF": mesmo padrao de asaas_transfers.pagamento_efetuado_evento_id.
alter table public.notas_fiscais
  add column if not exists nf_autorizada_evento_id uuid;

comment on column public.notas_fiscais.nf_autorizada_evento_id is
  'Evento nf.autorizada ja publicado para esta NF. Preenchido uma vez pelo gatilho; e a marca de idempotencia.';

-- 3. O publicador por VINCULO: publica nf.autorizada para (nota fiscal, pedido).
--    Fica numa funcao propria porque o par notafiscal x pedido pode nascer de dois
--    lados: a NF virar 'autorizada', ou o vinculo com o pedido ser criado depois
--    (NF importada ja autorizada, webhook informa o pedido em seguida).
create or replace function private.notas_fiscais_publica_nf_autorizada_do_vinculo(
  p_nota_fiscal_id uuid,
  p_champions_pedido_id text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nf        record;
  v_vinculo   record;
  v_saiu      text;
  v_evento_id uuid;
begin
  select id, numero, serie, chave_acesso, data_emissao, valor_total, xml_url, empresa_id
    into v_nf
    from public.notas_fiscais
   where id = p_nota_fiscal_id
     and status = 'autorizada';
  if not found then
    return null;
  end if;

  select champions_pedido_id, remessa_id, pedido_numero, despacho_limite, evento_id
    into v_vinculo
    from public.nota_fiscal_pedidos
   where nota_fiscal_id = p_nota_fiscal_id
     and champions_pedido_id = p_champions_pedido_id;
  if not found or v_vinculo.evento_id is not null then
    return null;
  end if;

  v_saiu := public.eventos_publicar(
    'nf.autorizada', 'finance',
    jsonb_strip_nulls(jsonb_build_object(
      'numero',           v_nf.numero,
      'serie',            v_nf.serie,
      'chave',            v_nf.chave_acesso,
      'autorizada_em',    coalesce(v_nf.data_emissao, now()),
      'valor_total',      coalesce(v_nf.valor_total, 0),
      'danfe_url',        v_nf.xml_url,
      'pedido_numero',    v_vinculo.pedido_numero,
      'remessa_id',       v_vinculo.remessa_id,
      'despacho_limite',  v_vinculo.despacho_limite
    )),
    jsonb_strip_nulls(jsonb_build_object(
      'finance_nf_id',         v_nf.id::text,
      'champions_pedido_id',   v_vinculo.champions_pedido_id,
      'finance_empresa_id',    v_nf.empresa_id::text,
      'singu_empresa_id',      v_nf.empresa_id::text
    )),
    'nf.autorizada:' || v_nf.id::text || ':' || v_vinculo.champions_pedido_id
  );
  -- eventos_publicar devolve TEXTO: um uuid quando publicou, ou
  -- 'sem_destino_ativo' quando nao ha assinante. Publicar e aviso; a nota fiscal
  -- e o fato. Aviso que falha vira registro (evento_publicacao_falha, gravado la),
  -- nunca erro que impede a NF de ser gravada.
  v_evento_id := case when v_saiu ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                      then v_saiu::uuid end;
  if v_evento_id is null then
    return null;
  end if;

  update public.nota_fiscal_pedidos
     set evento_id = v_evento_id
   where nota_fiscal_id = p_nota_fiscal_id
     and champions_pedido_id = p_champions_pedido_id
     and evento_id is null;

  update public.notas_fiscais
     set nf_autorizada_evento_id = coalesce(nf_autorizada_evento_id, v_evento_id)
   where id = p_nota_fiscal_id;

  return v_evento_id;
end;
$$;

revoke all on function private.notas_fiscais_publica_nf_autorizada_do_vinculo(uuid, text) from public, anon, authenticated;
grant execute on function private.notas_fiscais_publica_nf_autorizada_do_vinculo(uuid, text) to postgres, supabase_admin, service_role;

-- 4. Gatilho da NF: dispara quando a NF chega ou muda para status 'autorizada'.
create or replace function public.notas_fiscais_publica_nf_autorizada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vinculo   record;
  v_evento_id uuid;
  v_primeiro  uuid;
begin
  -- So vale a transicao para 'autorizada', nao cada UPDATE em cima dela.
  if new.status is distinct from 'autorizada' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status is not distinct from 'autorizada' then
    return new;
  end if;
  -- Nao olhar nf_autorizada_evento_id aqui: a marca e por vinculo (um pedido por
  -- evento). A guarda de "ja autorizada" acima ja barra a repeticao da transicao.

  -- Sem vinculo com pedido nao ha champions_pedido_id, que o contrato exige.
  -- A NF tem de faturar contra um pedido: sem isso, a tentativa fica registrada
  -- e o financeiro resolve o vinculo em vez de o evento sair incompleto.
  for v_vinculo in
    select champions_pedido_id
      from public.nota_fiscal_pedidos
     where nota_fiscal_id = new.id
  loop
    v_evento_id := private.notas_fiscais_publica_nf_autorizada_do_vinculo(new.id, v_vinculo.champions_pedido_id);
    v_primeiro  := coalesce(v_primeiro, v_evento_id);
  end loop;

  new.nf_autorizada_evento_id := coalesce(new.nf_autorizada_evento_id, v_primeiro);
  return new;
end;
$$;

revoke all on function public.notas_fiscais_publica_nf_autorizada() from public, anon, authenticated;

drop trigger if exists notas_fiscais_publica_nf_autorizada on public.notas_fiscais;
create trigger notas_fiscais_publica_nf_autorizada
  after insert or update of status on public.notas_fiscais
  for each row
  execute function public.notas_fiscais_publica_nf_autorizada();

-- 5. Gatilho do vinculo: NF que ja nasceu 'autorizada' e recebe o pedido depois
--    precisa avisar na hora do vinculo. Sem isso o nf.autorizada nunca sairia
--    nesse caminho (o gatilho da NF nao ve INSERT em nota_fiscal_pedidos).
create or replace function public.nota_fiscal_pedidos_publica_para_nf_autorizada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.evento_id is null then
    perform private.notas_fiscais_publica_nf_autorizada_do_vinculo(new.nota_fiscal_id, new.champions_pedido_id);
  end if;
  return null;
end;
$$;

revoke all on function public.nota_fiscal_pedidos_publica_para_nf_autorizada() from public, anon, authenticated;

drop trigger if exists nota_fiscal_pedidos_publica_para_nf_autorizada on public.nota_fiscal_pedidos;
create trigger nota_fiscal_pedidos_publica_para_nf_autorizada
  after insert or update of champions_pedido_id, nota_fiscal_id on public.nota_fiscal_pedidos
  for each row
  execute function public.nota_fiscal_pedidos_publica_para_nf_autorizada();
