import { Component, signal } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';
import { ListasConsulta } from '../../features/listas/listas-consulta/listas-consulta';

type Vista = 'inicio' | 'listas-aerolinea';

@Component({
  selector: 'app-planning-agapex',
  standalone: true,
  imports: [AgUi, ListasConsulta],
  templateUrl: './planning-agapex.html',
  styleUrl: './planning-agapex.scss'
})
export class PlanningAgapex {

  vistaActual = signal<Vista>('inicio');

  desktopNavItems = [
    {
      label: 'Inicio',
      icon: '⌂',
      route: 'inicio'
    },
    {
      label: 'Listas de aerolínea',
      icon: '☰',
      route: 'listas-aerolinea'
    }
  ];

  cambiarVista(vista: string) {
    if (vista === 'inicio' || vista === 'listas-aerolinea') {
      this.vistaActual.set(vista);
    }
  }
}
