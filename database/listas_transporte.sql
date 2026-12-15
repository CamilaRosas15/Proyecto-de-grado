create table if not exists public.listas_transporte (
  id             uuid primary key default gen_random_uuid(),
  area_id        uuid not null references public.areas(id),
  grupo          varchar(10) not null,
  fecha_servicio date not null,
  turno          varchar(10) not null
                   check (turno in ('MANANA', 'TARDE', 'NOCHE')),
  estado         varchar(10) not null default 'BORRADOR'
                   check (estado in ('BORRADOR', 'PUBLICADA')),
  creado_por     uuid not null references public.usuarios(id),
  creado_en      timestamptz not null default now(),
  publicado_en   timestamptz
);

alter table public.listas_transporte
  add column if not exists cambios text;

create table if not exists public.lista_pasajeros (
  id          uuid primary key default gen_random_uuid(),
  lista_id    uuid not null references public.listas_transporte(id) on delete cascade,
  pasajero_id uuid not null references public.pasajeros(id),
  unique (lista_id, pasajero_id)
);

create index if not exists idx_listas_transporte_creado_por
  on public.listas_transporte (creado_por);
create index if not exists idx_listas_transporte_estado_fecha
  on public.listas_transporte (estado, fecha_servicio);
create index if not exists idx_lista_pasajeros_lista
  on public.lista_pasajeros (lista_id);


alter table public.listas_transporte enable row level security;
alter table public.lista_pasajeros   enable row level security;

create table if not exists public.registros_servicio (
  id            uuid primary key default gen_random_uuid(),
  pasajero_id   uuid not null references public.pasajeros(id),
  conductor_id  uuid not null references public.conductores(id),
  sentido       varchar(10) not null check (sentido in ('RECOJO', 'SALIDA')),
  fecha         date not null,
  hora_inicio   time not null,
  hora_fin      time not null,
  placa         varchar(15),
  numero_movil  varchar(10),
  area_nombre   varchar(100),
  direccion     text,
  observaciones varchar(300),
  firma         text not null,
  firmado_en    timestamptz not null default now(),
  unique (pasajero_id, fecha, sentido, hora_inicio)
);

alter table public.registros_servicio enable row level security;

notify pgrst, 'reload schema';
