drop policy if exists "comprovantes_select_auth" on storage.objects;
drop policy if exists "comprovantes_insert_auth" on storage.objects;
drop policy if exists "comprovantes_update_auth" on storage.objects;
drop policy if exists "comprovantes_delete_auth" on storage.objects;

create policy "comprovantes_select_auth"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'comprovantes-financeiro'
  and exists (
    select 1 from public.user_empresas ue
    where ue.user_id = auth.uid()
      and ue.ativo = true
      and ue.empresa_id::text = split_part(objects.name, '/', 1)
  )
);

create policy "comprovantes_insert_auth"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'comprovantes-financeiro'
  and exists (
    select 1 from public.user_empresas ue
    where ue.user_id = auth.uid()
      and ue.ativo = true
      and ue.empresa_id::text = split_part(objects.name, '/', 1)
  )
);

create policy "comprovantes_update_auth"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'comprovantes-financeiro'
  and exists (
    select 1 from public.user_empresas ue
    where ue.user_id = auth.uid()
      and ue.ativo = true
      and ue.empresa_id::text = split_part(objects.name, '/', 1)
  )
)
with check (
  bucket_id = 'comprovantes-financeiro'
  and exists (
    select 1 from public.user_empresas ue
    where ue.user_id = auth.uid()
      and ue.ativo = true
      and ue.empresa_id::text = split_part(objects.name, '/', 1)
  )
);

create policy "comprovantes_delete_auth"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'comprovantes-financeiro'
  and exists (
    select 1 from public.user_empresas ue
    where ue.user_id = auth.uid()
      and ue.ativo = true
      and ue.empresa_id::text = split_part(objects.name, '/', 1)
  )
);
