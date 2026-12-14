import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import {
  ICONO_NOTIFICACION,
  Notificacion,
  Notificaciones,
  tiempoRelativo,
} from '../../../core/services/notificaciones';

@Component({
  selector: 'app-ag-notificaciones',
  standalone: true,
  templateUrl: './ag-notificaciones.html',
  styleUrl: './ag-notificaciones.scss',
})
export class AgNotificaciones implements OnInit {
  readonly servicio = inject(Notificaciones);
  readonly icono = ICONO_NOTIFICACION;
  readonly tiempo = tiempoRelativo;

  @Input() variante: 'panel' | 'pagina' = 'pagina';

  @Output() abierta = new EventEmitter<void>();

  ngOnInit(): void {
    void this.servicio.cargar();
  }

  async abrir(notificacion: Notificacion): Promise<void> {
    this.abierta.emit();
    await this.servicio.abrir(notificacion);
  }
}
