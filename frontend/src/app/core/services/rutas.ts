import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Auth } from './auth';

const API_URL = 'http://localhost:3000';

export type Sentido = 'IDA' | 'REGRESO';

export interface EstrategiaRutaInfo {
  nombre: string;
  descripcion: string;
}

export interface PasajeroRuta {
  pasajeroId: string;
  nombre: string;
  direccion: string | null;
  enlaceMapa: string | null;
  latitud: number;
  longitud: number;
  orden: number;
  distanciaAeropuertoKm: number;
}

export interface GrupoRuta {
  numero: number;
  vehiculo: string;
  capacidad: number;
  distanciaKm: number;
  pasajeros: PasajeroRuta[];
}

export interface ResultadoRuta {
  estrategia: string;
  sentido: Sentido;
  destino: { nombre: string; latitud: number; longitud: number };
  distanciaTotalKm: number;
  grupos: GrupoRuta[];
  sinUbicacion: { pasajeroId: string; nombre: string; direccion: string | null }[];
}

@Injectable({ providedIn: 'root' })
export class Rutas {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);

  async estrategias(): Promise<EstrategiaRutaInfo[]> {
    const headers = await this.headers();
    return firstValueFrom(this.http.get<EstrategiaRutaInfo[]>(`${API_URL}/rutas/estrategias`, { headers }));
  }

  async calcular(listaId: string | null, estrategia: string, sentido: Sentido): Promise<ResultadoRuta> {
    const headers = await this.headers();
    const ruta = listaId ? `lista/${encodeURIComponent(listaId)}` : 'simulacion';
    return firstValueFrom(
      this.http.get<ResultadoRuta>(`${API_URL}/rutas/${ruta}`, {
        headers,
        params: { estrategia, sentido },
      }),
    );
  }

  private async headers() {
    const { data } = await this.auth.getSession();
    if (!data.session) {
      throw new Error('SIN_SESION');
    }
    return { Authorization: `Bearer ${data.session.access_token}` };
  }
}
