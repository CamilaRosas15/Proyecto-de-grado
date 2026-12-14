export const TIPOS_VEHICULO = ['MOVIL', 'BUS', 'VAGONETA', 'COASTER'] as const;

export type TipoVehiculo = (typeof TIPOS_VEHICULO)[number];

export class CreateConductorDto {
  nombres!: string;
  apellidos!: string;
  email!: string;
  password!: string;

  telefono!: string;
  tipo!: TipoVehiculo;
  licencia_numero!: string;
  licencia_vence?: string;
}
