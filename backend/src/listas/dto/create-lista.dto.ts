export const TURNOS = ['MANANA', 'TARDE', 'NOCHE'] as const;
export type Turno = (typeof TURNOS)[number];

export class CreateListaDto {
  area_id!: string;
  grupo!: string;
  fecha_servicio!: string;
  turno!: Turno;
  pasajero_ids!: string[];
}
