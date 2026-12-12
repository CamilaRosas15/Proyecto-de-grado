import { Injectable, signal } from '@angular/core';

export type TipoModal = 'exito' | 'error' | 'info' | 'confirmar';

export interface DatosModal {
  tipo: TipoModal;
  titulo: string;
  mensaje: string;
  textoAceptar: string;
  textoCancelar?: string;
}

/**
 * Muestra mensajes en un modal propio en lugar de alert() y confirm()
 * del navegador. El modal se dibuja en <app-ag-modal> (app.html).
 */
@Injectable({ providedIn: 'root' })
export class Modal {
  readonly actual = signal<DatosModal | null>(null);

  private responder: ((aceptado: boolean) => void) | null = null;

  exito(mensaje: string, titulo = 'Listo'): Promise<void> {
    return this.abrir({ tipo: 'exito', titulo, mensaje, textoAceptar: 'Aceptar' }).then(() => {});
  }

  error(mensaje: string, titulo = 'Algo salió mal'): Promise<void> {
    return this.abrir({ tipo: 'error', titulo, mensaje, textoAceptar: 'Entendido' }).then(() => {});
  }

  info(mensaje: string, titulo = 'Aviso'): Promise<void> {
    return this.abrir({ tipo: 'info', titulo, mensaje, textoAceptar: 'Aceptar' }).then(() => {});
  }

  /** Devuelve true si la persona presiona el botón de aceptar. */
  confirmar(
    mensaje: string,
    titulo = '¿Estás segura?',
    textoAceptar = 'Confirmar',
    textoCancelar = 'Cancelar',
  ): Promise<boolean> {
    return this.abrir({ tipo: 'confirmar', titulo, mensaje, textoAceptar, textoCancelar });
  }

  cerrar(aceptado: boolean): void {
    const responder = this.responder;
    this.responder = null;
    this.actual.set(null);
    responder?.(aceptado);
  }

  private abrir(datos: DatosModal): Promise<boolean> {
    // Si ya había uno abierto, se cierra como cancelado.
    this.cerrar(false);
    this.actual.set(datos);
    return new Promise(resolve => (this.responder = resolve));
  }
}
