import { Component, HostListener, inject } from '@angular/core';
import { AgButton } from '../ag-button/ag-button';
import { Modal } from '../../../core/services/modal';

const ICONO = {
  exito: 'check_circle',
  error: 'error',
  info: 'info',
  confirmar: 'help',
} as const;

@Component({
  selector: 'app-ag-modal',
  standalone: true,
  imports: [AgButton],
  templateUrl: './ag-modal.html',
  styleUrl: './ag-modal.scss',
})
export class AgModal {
  readonly modal = inject(Modal);
  readonly icono = ICONO;

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void {
    if (this.modal.actual()) {
      this.modal.cerrar(false);
    }
  }
}
