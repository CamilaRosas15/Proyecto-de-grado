alter table public.ubicaciones
  add column if not exists latitud  numeric(9, 6),
  add column if not exists longitud numeric(9, 6);

alter table public.ubicaciones
  drop constraint if exists chk_ubicacion_coordenadas;

alter table public.ubicaciones
  add constraint chk_ubicacion_coordenadas check (
    (latitud is null and longitud is null)
    or (latitud between -90 and 90 and longitud between -180 and 180)
  );

notify pgrst, 'reload schema';
