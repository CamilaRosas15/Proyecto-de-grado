import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from './auth';
import { Modal } from './modal';

const API_URL = 'http://localhost:3000';

const INTERVALO_MS = 30_000;

export type TipoNotificacion =
  | 'LISTA_ENVIADA'
  | 'SERVICIO_ASIGNADO'
  | 'SERVICIO_MODIFICADO'
  | 'SERVICIO_CANCELADO'
  | 'GENERAL';

export interface Notificacion {
  id: string;
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
  enlace: string | null;
  leida: boolean;
  creada_en: string;
  leida_en: string | null;
}

export const ICONO_NOTIFICACION: Record<TipoNotificacion, string> = {
  LISTA_ENVIADA: 'assignment',
  SERVICIO_ASIGNADO: 'directions_bus',
  SERVICIO_MODIFICADO: 'edit_calendar',
  SERVICIO_CANCELADO: 'event_busy',
  GENERAL: 'notifications',
};

@Injectable({ providedIn: 'root' })
export class Notificaciones {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly modal = inject(Modal);

  readonly noLeidas = signal(0);
  readonly lista = signal<Notificacion[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly sinConexion = signal(false);

  private temporizador: ReturnType<typeof setInterval> | null = null;

  iniciarSondeo(): void {
    this.detenerSondeo();
    void this.actualizarConteo();
    this.temporizador = setInterval(() => void this.actualizarConteo(), INTERVALO_MS);
  }

  reiniciar(): void {
    this.detenerSondeo();
    this.noLeidas.set(0);
    this.lista.set([]);
    this.error.set('');
    this.sinConexion.set(false);
  }

  detenerSondeo(): void {
    if (this.temporizador) {
      clearInterval(this.temporizador);
      this.temporizador = null;
    }
  }

  async actualizarConteo(): Promise<void> {
    try {
      const headers = await this.headers();
      const { total } = await firstValueFrom(
        this.http.get<{ total: number }>(`${API_URL}/notificaciones/no-leidas`, { headers }),
      );
      this.noLeidas.set(total);
      this.sinConexion.set(false);
    } catch (error) {
      await this.manejarError(error);
    }
  }

  async cargar(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const headers = await this.headers();
      const lista = await firstValueFrom(
        this.http.get<Notificacion[]>(`${API_URL}/notificaciones`, { headers }),
      );
      this.lista.set(lista);
      this.noLeidas.set(lista.filter(n => !n.leida).length);
      this.sinConexion.set(false);
    } catch (error) {
      if (!(await this.manejarError(error))) {
        this.error.set('No se pudieron cargar las notificaciones.');
      }
    } finally {
      this.cargando.set(false);
    }
  }

  async abrir(notificacion: Notificacion): Promise<void> {
    if (!notificacion.leida) {
      this.marcarLocal(n => n.id === notificacion.id);
      try {
        const headers = await this.headers();
        await firstValueFrom(
          this.http.patch(`${API_URL}/notificaciones/${encodeURIComponent(notificacion.id)}/leida`, {}, { headers }),
        );
      } catch {
        void this.actualizarConteo();
      }
    }

    if (notificacion.enlace) {
      await this.router.navigateByUrl(notificacion.enlace);
    }
  }

  async marcarTodasLeidas(): Promise<void> {
    this.marcarLocal(() => true);
    try {
      const headers = await this.headers();
      await firstValueFrom(this.http.patch(`${API_URL}/notificaciones/leidas`, {}, { headers }));
    } catch {
      void this.cargar();
    }
  }

  private marcarLocal(condicion: (n: Notificacion) => boolean): void {
    const ahora = new Date().toISOString();
    this.lista.update(lista =>
      lista.map(n => (!n.leida && condicion(n) ? { ...n, leida: true, leida_en: ahora } : n)),
    );
    this.noLeidas.set(this.lista().filter(n => !n.leida).length);
  }

  /**
   * Sin conexión: la campana se pone gris y se reintenta en el siguiente ciclo.
   * Sesión vencida (401) o cuenta sin acceso (403): se detiene el sondeo y se vuelve al login.
   * Devuelve true si el error ya fue atendido.
   */
  private async manejarError(error: unknown): Promise<boolean> {
    if (error instanceof Error && error.message === 'SIN_SESION') {
      this.reiniciar();
      return true;
    }

    if (error instanceof HttpErrorResponse && (error.status === 401 || error.status === 403)) {
      await this.cerrarPorSesion(
        error.status === 401
          ? 'Tu sesión terminó. Vuelve a iniciar sesión.'
          : 'Tu cuenta ya no tiene acceso a AGAPEX.',
      );
      return true;
    }

    if (error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500)) {
      this.sinConexion.set(true);
      return true;
    }

    return false;
  }

  private cerrandoSesion = false;

  private async cerrarPorSesion(mensaje: string): Promise<void> {
    if (this.cerrandoSesion) return;
    this.cerrandoSesion = true;

    this.reiniciar();
    await this.auth.signOut().catch(() => {});
    await this.router.navigateByUrl('/login');
    this.cerrandoSesion = false;

    void this.modal.info(mensaje, 'Sesión finalizada');
  }

  private async headers() {
    const { data } = await this.auth.getSession();
    if (!data.session) {
      throw new Error('SIN_SESION');
    }
    return { Authorization: `Bearer ${data.session.access_token}` };
  }
}

export function tiempoRelativo(fechaIso: string, ahora = new Date()): string {
  const minutos = Math.floor((ahora.getTime() - new Date(fechaIso).getTime()) / 60_000);
  if (minutos < 1) return 'hace un momento';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  if (horas < 48) return 'ayer';
  return new Date(fechaIso).toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
