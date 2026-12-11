-- Cambio de enfoque: cada usuario (o invitado) tiene su propio Excel.
--   cosas/<usuario>.xlsx   y   invitados/<id>.xlsx
-- (ya aplicado en el proyecto remoto)
drop policy if exists "inventario_leer_equipos" on storage.objects;
drop policy if exists "inventario_crear_equipos" on storage.objects;
drop policy if exists "inventario_actualizar_equipos" on storage.objects;

create policy "inventario_leer_cosas" on storage.objects for select to anon, authenticated
  using (bucket_id = 'inventario' and (name like 'cosas/%.xlsx' or name like 'invitados/%.xlsx'));
create policy "inventario_crear_cosas" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'inventario' and (name like 'cosas/%.xlsx' or name like 'invitados/%.xlsx'));
create policy "inventario_actualizar_cosas" on storage.objects for update to anon, authenticated
  using (bucket_id = 'inventario' and (name like 'cosas/%.xlsx' or name like 'invitados/%.xlsx'))
  with check (bucket_id = 'inventario' and (name like 'cosas/%.xlsx' or name like 'invitados/%.xlsx'));
