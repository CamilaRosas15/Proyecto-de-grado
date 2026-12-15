import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Auth } from './auth';

const API_URL = 'http://localhost:3000/registros';

export type SentidoRegistro = 'RECOJO' | 'SALIDA';

interface DatosRegistro {
  sentido: SentidoRegistro;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  placa: string | null;
  numero_movil: string | null;
  observaciones: string | null;
  firma: string;
}

export interface NuevoRegistro extends DatosRegistro {
  conductor_id: string;
}

export interface Registro extends DatosRegistro {
  id: string;
  conductor: string;
  area_nombre: string | null;
  direccion: string | null;
  firmado_en: string;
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

  async crear(datos: NuevoRegistro) {
    const headers = await this.auth.cabeceras();
    return firstValueFrom(this.http.post<{ mensaje: string }>(API_URL, datos, { headers }));
  }
}
