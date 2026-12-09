-- 20261214160000_alertas_empresa_id_fallback_user_empresas.sql
--
-- Causa (medida em 09/12/2026 no projeto bwwbeyolnnzppeuhgkcd):
--   `trg_alertas_set_empresa BEFORE INSERT ON alertas` executa
--   `set_empresa_id_from_profile()`, que resolvia a empresa por
--   `profiles.user_id = NEW.user_id`. Em producao `profiles.user_id` esta
--   NULL em 2 dos 3 perfis (o id do auth fica em `profiles.id`), entao o
--   gatilho nao preenchia nada e o alerta nascia com `empresa_id` NULL.
--   `useAlertas.buscarAlertas` filtra `.eq('empresa_id', ...)`, logo todo
--   alerta sem empresa e invisivel no app: 1.792 de 2.205 linhas, incluindo
--   todos os alertas de ti@promobrindes.com.br e adm01@promobrindes.com.br
--   desde 28/07/2026 (`gerar_alertas_vencimento` cria 21/dia e so 7 apareciam).
--
-- Correcao: cadeia de fallback na mesma funcao (nao muda assinatura nem
-- seguranca, continua SECURITY DEFINER com search_path=public) e backfill das
-- linhas historicas. O mesmo gatilho serve `solicitacoes_lgpd`, que ganha a
-- mesma resolucao.
--
-- Backfill: marca como lido o que tem mais de 7 dias, para o selo de nao
-- lidos nao abrir com meses de historico de uma vez; o alerta continua na
-- lista e os recentes chegam nao lidos.

create or replace function public.set_empresa_id_from_profile()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
BEGIN
  -- 1) perfil pelo id do auth (coluna canonica em producao)
  IF NEW.empresa_id IS NULL THEN
    SELECT p.empresa_id INTO NEW.empresa_id
    FROM public.profiles p
    WHERE p.id = NEW.user_id
      AND p.empresa_id IS NOT NULL
    LIMIT 1;
  END IF;

  -- 2) perfil pela coluna legada profiles.user_id
  IF NEW.empresa_id IS NULL THEN
    SELECT p.empresa_id INTO NEW.empresa_id
    FROM public.profiles p
    WHERE p.user_id = NEW.user_id
      AND p.empresa_id IS NOT NULL
    LIMIT 1;
  END IF;

  -- 3) vinculo ativo em user_empresas (fonte de verdade do escopo)
  IF NEW.empresa_id IS NULL THEN
    SELECT ue.empresa_id INTO NEW.empresa_id
    FROM public.user_empresas ue
    WHERE ue.user_id = NEW.user_id
      AND ue.ativo = true
    ORDER BY ue.is_default DESC NULLS LAST, ue.created_at NULLS LAST
    LIMIT 1;
  END IF;

  RETURN NEW;
END;
$function$;

comment on function public.set_empresa_id_from_profile() is
  'Resolve alertas.empresa_id / solicitacoes_lgpd.empresa_id na insercao: profiles.id, depois profiles.user_id (legado), depois o vinculo ativo em user_empresas. Antes so olhava profiles.user_id e deixava 1.792 alertas invisiveis para a UI.';

-- Backfill das linhas historicas sem empresa.
with resolvido as (
  select a.id,
         coalesce(
           (select p.empresa_id from public.profiles p
             where p.id = a.user_id and p.empresa_id is not null limit 1),
           (select p.empresa_id from public.profiles p
             where p.user_id = a.user_id and p.empresa_id is not null limit 1),
           (select ue.empresa_id from public.user_empresas ue
             where ue.user_id = a.user_id and ue.ativo = true
             order by ue.is_default desc nulls last, ue.created_at nulls last limit 1)
         ) as empresa_id
  from public.alertas a
  where a.empresa_id is null
)
update public.alertas a
set empresa_id = r.empresa_id,
    lido = case when a.created_at < now() - interval '7 days' then true else a.lido end
from resolvido r
where r.id = a.id
  and r.empresa_id is not null;

with resolvido as (
  select s.id,
         coalesce(
           (select p.empresa_id from public.profiles p
             where p.id = s.user_id and p.empresa_id is not null limit 1),
           (select p.empresa_id from public.profiles p
             where p.user_id = s.user_id and p.empresa_id is not null limit 1),
           (select ue.empresa_id from public.user_empresas ue
             where ue.user_id = s.user_id and ue.ativo = true
             order by ue.is_default desc nulls last, ue.created_at nulls last limit 1)
         ) as empresa_id
  from public.solicitacoes_lgpd s
  where s.empresa_id is null
)
update public.solicitacoes_lgpd s
set empresa_id = r.empresa_id
from resolvido r
where r.id = s.id
  and r.empresa_id is not null;
