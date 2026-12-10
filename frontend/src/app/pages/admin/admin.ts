
import { Component, signal } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [AgUi],
  templateUrl: './admin.html',
  styleUrl: './admin.scss'
})
export class Admin {
  vistaActual = signal<'inicio' | 'crear-cuenta'>('inicio');

  desktopNavItems = [
    {
      label: 'Crear cuenta',
      icon: '⊕',
      route: 'crear-cuenta'
    }
  ];

  cambiarVista(vista: string) {
    console.log('Se hizo clic en:', vista);

    if (vista === 'crear-cuenta') {
      this.vistaActual.set('crear-cuenta');
      console.log('Vista actual:', this.vistaActual());
    }
  }
}
