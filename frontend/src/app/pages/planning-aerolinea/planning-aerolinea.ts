import { Component, signal } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';
import { CrearLista } from '../../features/listas/crear-lista/crear-lista';
import { ListasConsulta } from '../../features/listas/listas-consulta/listas-consulta';
import { InicioAerolinea } from '../../features/listas/inicio-aerolinea/inicio-aerolinea';

type Vista = 'inicio' | 'crear-lista' | 'editar-lista' | 'mis-listas' | 'listas-enviadas';

@Component({
  selector: 'app-planning-aerolinea',
  standalone: true,
  imports: [AgUi, InicioAerolinea, CrearLista, ListasConsulta],
  templateUrl: './planning-aerolinea.html',
  styleUrl: './planning-aerolinea.scss'
})
export class PlanningAerolinea {

  vistaActual = signal<Vista>('inicio');
  listaAbierta = signal<string | null>(null);

  desktopNavItems = [
    {
      label: 'Inicio',
      icon: '⌂',
      route: 'inicio'
    },
    {
      label: 'Crear lista',
      icon: '⊕',
      route: 'crear-lista'
    },
    {
      label: 'Mis listas',
      icon: '☰',
      route: 'mis-listas'
    },
    {
      label: 'Listas enviadas',
      icon: '➤',
      route: 'listas-enviadas'
    }
  ];

  cambiarVista(vista: string) {
    if (vista === 'inicio' || vista === 'crear-lista' || vista === 'mis-listas' || vista === 'listas-enviadas') {
      this.listaAbierta.set(null);
      this.vistaActual.set(vista);
    }
  }

  verLista(id: string) {
    this.abrirLista(id, 'mis-listas');
  }

  editarLista(id: string) {
    this.abrirLista(id, 'editar-lista');
  }

  private abrirLista(id: string, vista: Vista) {
    this.listaAbierta.set(id);
    this.vistaActual.set(vista);
  }
}
