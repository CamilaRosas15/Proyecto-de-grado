export const TURNOS = ['MANANA', 'TARDE', 'NOCHE'] as const;
export type Turno = (typeof TURNOS)[number];

export class UpdateListaDto {
  fecha_servicio!: string;
  turno!: Turno;
  pasajero_ids!: string[];
}

export class CreateListaDto extends UpdateListaDto {
  area_id!: string;
  grupo!: string;
}
