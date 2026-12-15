import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Auth } from './auth';

const API_URL = 'http://localhost:3000';

export type Turno = 'MANANA' | 'TARDE' | 'NOCHE';
export type EstadoLista = 'BORRADOR' | 'PUBLICADA';

export const TURNO_LABEL: Record<Turno, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  NOCHE: 'Noche',
};

export const ESTADO_LABEL: Record<EstadoLista, string> = {
  BORRADOR: 'Borrador',
  PUBLICADA: 'Enviada',
};

export interface Area {
  id: string;
  nombre: string;
}

export interface PasajeroDisponible {
  pasajero_id: string;
  grupo: string;
  pasajeros: {
    id: string;
    usuarios: { nombres: string; apellidos: string } | null;
  } | null;
}

export interface ListaResumen {
  id: string;
  area_id: string | null;
  area_nombre: string;
  grupo: string;
  fecha_servicio: string;
  turno: Turno;
  estado: EstadoLista;
  creado_en: string;
  publicado_en: string | null;
  cambios: string | null;
  creado_por_nombre: string;
  cantidad_pasajeros: number;
}

export interface PasajeroLista {
  pasajero_id: string;
  nombres: string;
  apellidos: string;
  telefono: string | null;
  direccion: string | null;
  referencia: string | null;
  enlace_mapa: string | null;
  latitud: number | null;
  longitud: number | null;
}

export interface ListaDetalle extends ListaResumen {
  pasajeros: PasajeroLista[];
}

export interface EditarListaPayload {
  fecha_servicio: string;
  turno: Turno;
  pasajero_ids: string[];
}

export interface CrearListaPayload extends EditarListaPayload {
  area_id: string;
  grupo: string;
}

interface RespuestaLista {
  mensaje: string;
  lista: ListaDetalle;
}

@Injectable({ providedIn: 'root' })
export class ListasTransporte {
  constructor(
    private readonly http: HttpClient,
    private readonly auth: Auth,
  ) {}

  getUsuarioActual() {
    return this.get<{ nombres: string; apellidos: string }>('/auth/me');
  }

  getAreas() {
    return this.get<Area[]>('/users/areas');
  }

  getGrupos(areaId: string) {
    return this.get<string[]>('/users/grupos', { areaId });
  }

  getPasajeros(areaId: string, grupo: string) {
    return this.get<PasajeroDisponible[]>('/users/pasajeros', { areaId, grupo });
  }

  getListas(fecha?: string) {
    return this.get<ListaResumen[]>('/listas', fecha ? { fecha } : undefined);
  }

  getLista(id: string) {
    return this.get<ListaDetalle>(`/listas/${encodeURIComponent(id)}`);
  }

  async crearLista(payload: CrearListaPayload) {
    const headers = await this.auth.cabeceras();
    return firstValueFrom(
      this.http.post<RespuestaLista>(`${API_URL}/listas`, payload, { headers }),
    );
  }

  publicarLista(id: string) {
    return this.patch(`${id}/publicar`);
  }

  editarLista(id: string, payload: EditarListaPayload) {
    return this.patch(id, payload);
  }

  marcarRevisada(id: string, cambios: string) {
    return this.patch(`${id}/revisada`, { cambios });
  }

  static mensajeError(error: unknown, porDefecto: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) return 'No se pudo conectar con el servidor.';
      const msg = error.error?.message;
      if (Array.isArray(msg)) return msg.join('. ');
      if (typeof msg === 'string' && msg) return msg;
    }
    if (error instanceof Error && error.message === 'SIN_SESION') {
      return 'No hay una sesión activa. Vuelve a iniciar sesión.';
    }
    return porDefecto;
  }

  private async patch(ruta: string, datos: object = {}) {
    const headers = await this.auth.cabeceras();
    return firstValueFrom(
      this.http.patch<RespuestaLista>(`${API_URL}/listas/${ruta}`, datos, { headers }),
    );
  }

  private async get<T>(path: string, params?: Record<string, string>) {
    const headers = await this.auth.cabeceras();
    return firstValueFrom(this.http.get<T>(`${API_URL}${path}`, { headers, params }));
  }
}

export function fechaIso(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatearFecha(fecha: string): string {
  const [y, m, d] = fecha.split('-').map(Number);
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${String(d).padStart(2, '0')}/${meses[m - 1]}/${y}`;
}
