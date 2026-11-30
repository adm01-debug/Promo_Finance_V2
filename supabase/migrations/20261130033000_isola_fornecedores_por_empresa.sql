-- fornecedores só era isolado por user_id (dono do registro), não por
-- empresa_id — diferente de todo o resto do schema multi-tenant. Dentro da
-- mesma empresa, um usuário não via fornecedor cadastrado por outro colega;
-- se o cadastrante saísse da empresa, o fornecedor ficava invisível pra
-- equipe inteira. O formulário (FornecedorForm.tsx) já grava empresa_id no
-- insert desde que a coluna existe — só a RLS ficou presa no modelo antigo.
--
-- Backfill primeiro: os 5 registros de produção têm empresa_id NULL, todos
-- do mesmo user_id, que tem vínculo ativo em uma única empresa — sem
-- ambiguidade. Sem este passo, trocar a policy agora deixaria os 5
-- inacessíveis pra todo mundo (empresa_acessivel(NULL) = false).
update public.fornecedores f
set empresa_id = ue.empresa_id
from public.user_empresas ue
where f.empresa_id is null
  and ue.user_id = f.user_id
  and ue.ativo = true
  and (select count(*) from public.user_empresas ue2
       where ue2.user_id = f.user_id and ue2.ativo = true) = 1;

drop policy if exists "fornecedores_owner_select" on public.fornecedores;
drop policy if exists "fornecedores_owner_insert" on public.fornecedores;
drop policy if exists "fornecedores_owner_update" on public.fornecedores;
drop policy if exists "fornecedores_owner_delete" on public.fornecedores;

create policy "fornecedores_tenant_select"
on public.fornecedores
for select
to authenticated
using (empresa_acessivel(empresa_id));

create policy "fornecedores_tenant_manage"
on public.fornecedores
for all
to authenticated
using (
  has_any_role((select auth.uid()), array['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role])
  and empresa_acessivel(empresa_id)
)
with check (
  has_any_role((select auth.uid()), array['admin'::app_role, 'financeiro'::app_role, 'operacional'::app_role])
  and empresa_acessivel(empresa_id)
);
