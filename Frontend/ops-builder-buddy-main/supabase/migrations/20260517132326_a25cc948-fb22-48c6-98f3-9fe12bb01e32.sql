insert into storage.buckets (id, name, public) values ('challans', 'challans', true) on conflict (id) do nothing;

create policy "Public read challans"
on storage.objects for select
using (bucket_id = 'challans');

create policy "Anyone can upload challans"
on storage.objects for insert
with check (bucket_id = 'challans');