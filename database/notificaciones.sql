create table if not exists public.notificaciones (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null references public.usuarios(id) on delete cascade,
  tipo        varchar(40) not null,
  titulo      varchar(120) not null,
  mensaje     text not null,
  enlace      varchar(255),
  leida       boolean not null default false,
  creada_en   timestamptz not null default now(),
  leida_en    timestamptz,

  constraint chk_tipo_notificacion check (
    tipo in ('LISTA_ENVIADA', 'SERVICIO_ASIGNADO', 'SERVICIO_MODIFICADO', 'SERVICIO_CANCELADO', 'GENERAL')
  )
);

create index if not exists idx_notificaciones_usuario_fecha
  on public.notificaciones (usuario_id, creada_en desc);

create index if not exists idx_notificaciones_no_leidas
  on public.notificaciones (usuario_id)
  where leida = false;

alter table public.notificaciones enable row level security;

notify pgrst, 'reload schema';
