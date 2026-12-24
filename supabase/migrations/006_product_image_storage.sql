-- Product image uploads are public to view, but only authenticated admins
-- can upload or delete files. Database rows remain protected by existing
-- product_images RLS policies from migrations 001 and 002.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Admins can upload product images'
  ) then
    create policy "Admins can upload product images"
      on storage.objects for insert to authenticated
      with check (bucket_id = 'product-images' and public.is_admin());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Admins can delete product images'
  ) then
    create policy "Admins can delete product images"
      on storage.objects for delete to authenticated
      using (bucket_id = 'product-images' and public.is_admin());
  end if;
end $$;
