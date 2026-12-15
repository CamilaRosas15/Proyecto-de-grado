import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Auth } from './auth';

const API_URL = 'http://localhost:3000/users/cuentas';
const PERFIL_URL = 'http://localhost:3000/users/perfil';

export type EstadoCuenta = 'ACTIVO' | 'INACTIVO';

export const ROL_LABEL: Record<string, string> = {
  ADMINISTRADORA: 'Administradora',
  PLANIFICADOR: 'Planificadora AGAPEX',
  RESPONSABLE_AEROLINEA: 'Planificadora BOA',
  CONDUCTOR: 'Conductor',
  PASAJERO: 'Pasajero',
};

export interface Cuenta {
  id: string;
  nombres: string;
  apellidos: string;
  email: string | null;
  estado: string;
  rol: string;
  es_propia: boolean;
}

export interface CuentaDetalle {
  id: string;
  nombres: string;
  apellidos: string;
  email: string;
  estado: string;
  rol: string;
  area_id: string | null;
  grupo: string | null;
  conductor?: {
    telefono: string | null;
    tipo: string | null;
    licencia_numero: string | null;
    licencia_vence: string | null;
  } | null;
  pasajero?: {
    telefono: string | null;
    direccion?: string | null;
    enlace_mapa?: string | null;
    referencia?: string | null;
    latitud?: number | null;
    longitud?: number | null;
  };
}

export interface Punto {
  latitud: number;
  longitud: number;
}

export interface DatosContacto extends Partial<Punto> {
  telefono: string;
  direccion?: string;
  referencia?: string;
}

export interface Perfil extends CuentaDetalle {
  area_nombre: string | null;
}

@Injectable({ providedIn: 'root' })
export class Cuentas {
  readonly filtros = signal({ texto: '', rol: '', estado: '' });

  constructor(
    private readonly http: HttpClient,
    private readonly auth: Auth,
  ) {}

  async listar() {
    const headers = await this.headers();
    return firstValueFrom(this.http.get<Cuenta[]>(API_URL, { headers }));
  }

  async obtener(id: string) {
    const headers = await this.headers();
    return firstValueFrom(this.http.get<CuentaDetalle>(`${API_URL}/${id}`, { headers }));
  }

  async actualizar(id: string, datos: object) {
    const headers = await this.headers();
    return firstValueFrom(this.http.patch<{ mensaje: string }>(`${API_URL}/${id}`, datos, { headers }));
  }

  async cambiarEstado(id: string, estado: EstadoCuenta) {
    const headers = await this.headers();
    return firstValueFrom(
      this.http.patch<{ mensaje: string }>(`${API_URL}/${id}/estado`, { estado }, { headers }),
    );
  }

  async miPerfil() {
    const headers = await this.headers();
    return firstValueFrom(this.http.get<Perfil>(PERFIL_URL, { headers }));
  }

  async actualizarMiPerfil(datos: DatosContacto) {
    const headers = await this.headers();
    return firstValueFrom(this.http.patch<{ mensaje: string }>(PERFIL_URL, datos, { headers }));
  }

  private async headers() {
    const { data } = await this.auth.getSession();
    if (!data.session) {
      throw new Error('SIN_SESION');
    }
    return { Authorization: `Bearer ${data.session.access_token}` };
  }
}
