import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Auth } from './auth';

const API_URL = 'http://localhost:3000/registros';

export type SentidoRegistro = 'RECOJO' | 'SALIDA';

interface DatosViaje {
  sentido: SentidoRegistro;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  placa: string | null;
  numero_movil: string | null;
  conductor_id: string;
}

interface DatosFirma {
  observaciones: string | null;
  firma: string;
}

interface DetalleFirma extends DatosFirma {
  id: string;
  area_nombre: string | null;
  direccion: string | null;
  firmado_en: string;
}

export type NuevoRegistro = DatosViaje & DatosFirma;

export interface Viaje extends DatosViaje {
  conductor: string;
}

export type Registro = Viaje & DetalleFirma;

export interface Hoja extends Viaje {
  firmas: (DetalleFirma & { pasajero: string })[];
}

@Injectable({ providedIn: 'root' })
export class Registros {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);

  async conductores() {
    const headers = await this.auth.cabeceras();
    return firstValueFrom(this.http.get<{ id: string; nombre: string }[]>(`${API_URL}/conductores`, { headers }));
  }

  async listar() {
    const headers = await this.auth.cabeceras();
    return firstValueFrom(this.http.get<Registro[]>(API_URL, { headers }));
  }

  async viajes() {
    const headers = await this.auth.cabeceras();
    return firstValueFrom(this.http.get<Viaje[]>(`${API_URL}/viajes`, { headers }));
  }

  async hojas(desde: string, hasta: string) {
    const headers = await this.auth.cabeceras();
    return firstValueFrom(this.http.get<Hoja[]>(`${API_URL}/hojas`, { headers, params: { desde, hasta } }));
  }

  async crear(datos: NuevoRegistro) {
    const headers = await this.auth.cabeceras();
    return firstValueFrom(this.http.post<{ mensaje: string }>(API_URL, datos, { headers }));
  }
}
