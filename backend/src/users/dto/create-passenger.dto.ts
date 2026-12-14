export class CreatePassengerDto {
  nombres!: string;
  apellidos!: string;
  email!: string;
  password!: string;

  telefono!: string;

  direccion!: string;
  enlace_mapa?: string;
  latitud?: number | null;
  longitud?: number | null;
  referencia?: string;

  area_id!: string;
  grupo?: string;
  cargo?: string;
  fecha_inicio!: string;
}
