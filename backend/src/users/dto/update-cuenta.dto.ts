export class UpdateCuentaDto {
  nombres!: string;
  apellidos!: string;
  email!: string;

  area_id?: string;
  grupo?: string;

  telefono?: string;

  direccion?: string;
  enlace_mapa?: string;
  latitud?: number | null;
  longitud?: number | null;
  referencia?: string;

  tipo?: string;
  licencia_numero?: string;
  licencia_vence?: string;
}
