
import { Component } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [AgUi],
  templateUrl: './admin.html',
  styleUrl: './admin.scss'
})
export class Admin {

  vistaActual: 'inicio' | 'crear-cuenta' | 'formulario-boa' = 'inicio';

  desktopNavItems = [
    {
      label: 'Crear cuenta',
      icon: '⊕',
      route: 'crear-cuenta'
    }
  ];

  cambiarVista(vista: string) {
    if (vista === 'crear-cuenta') {
      this.vistaActual = 'crear-cuenta';
    }
  }

  abrirFormularioBoa() {
    this.vistaActual = 'formulario-boa';
  }

  volverACuentas() {
    this.vistaActual = 'crear-cuenta';
  }
}
