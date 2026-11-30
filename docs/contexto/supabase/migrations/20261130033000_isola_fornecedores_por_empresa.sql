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
