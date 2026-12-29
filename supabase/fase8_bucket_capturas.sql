-- Fase 8: bucket de capturas de boletos (seguro).
-- Solo imágenes, máx. 5 MB, cada usuario sube únicamente a su carpeta,
-- sin permiso para editar ni borrar. Lectura pública por URL (sin listado).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ticket-screenshots', 'ticket-screenshots', true, 5242880,
        array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "capturas: subir en su carpeta" on storage.objects;
create policy "capturas: subir en su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'ticket-screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
