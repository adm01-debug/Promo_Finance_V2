create policy "pedidos_compra_financeiro_update"
on public.pedidos_compra
for update
using (
  has_any_role((select auth.uid()), array['admin'::app_role, 'financeiro'::app_role])
  and empresa_acessivel(empresa_id)
)
with check (
  has_any_role((select auth.uid()), array['admin'::app_role, 'financeiro'::app_role])
  and empresa_acessivel(empresa_id)
);
