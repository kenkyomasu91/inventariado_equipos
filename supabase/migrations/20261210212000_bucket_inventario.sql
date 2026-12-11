-- Bucket privado donde vive equipos.xlsx (ya aplicado en el proyecto remoto).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('inventario', 'inventario', false, 10485760,
        array['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

-- Solo se permite leer y escribir el archivo equipos.xlsx dentro del bucket.
create policy "inventario_leer_equipos" on storage.objects for select to anon, authenticated
  using (bucket_id = 'inventario' and name = 'equipos.xlsx');
create policy "inventario_crear_equipos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'inventario' and name = 'equipos.xlsx');
create policy "inventario_actualizar_equipos" on storage.objects for update to anon, authenticated
  using (bucket_id = 'inventario' and name = 'equipos.xlsx')
  with check (bucket_id = 'inventario' and name = 'equipos.xlsx');
