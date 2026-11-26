-- Materiali degli esami (26/11/2026, migrazione materiali_storage): file privati nello Storage di Supabase.
-- Ogni studente scrive e legge solo nella sua cartella: materiali/<id utente>/<id>-<nome>. Massimo 20 MB a file.
-- I dati dei materiali (titolo, link, percorso) stanno in stato_utente, impostazioni.materiali.
insert into storage.buckets (id, name, public, file_size_limit)
values ('materiali', 'materiali', false, 20971520)
on conflict (id) do update set public = false, file_size_limit = 20971520;

create policy "materiali: leggo i miei" on storage.objects for select to authenticated
  using (bucket_id = 'materiali' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "materiali: carico nei miei" on storage.objects for insert to authenticated
  with check (bucket_id = 'materiali' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "materiali: cambio i miei" on storage.objects for update to authenticated
  using (bucket_id = 'materiali' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "materiali: tolgo i miei" on storage.objects for delete to authenticated
  using (bucket_id = 'materiali' and (storage.foldername(name))[1] = (select auth.uid())::text);
