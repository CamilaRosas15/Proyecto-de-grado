import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';
import { ListasConsulta } from '../../features/listas/listas-consulta/listas-consulta';
import { MapaRuta } from '../../features/rutas/mapa-ruta/mapa-ruta';

type Vista = 'inicio' | 'listas-aerolinea' | 'rutas';

@Component({
  selector: 'app-planning-agapex',
  standalone: true,
  imports: [AgUi, ListasConsulta, MapaRuta],
  templateUrl: './planning-agapex.html',
  styleUrl: './planning-agapex.scss'
})
export class PlanningAgapex {

  vistaActual = signal<Vista>('inicio');

  listaAbierta = signal<{ id: string | null }>({ id: null });

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const id = params.get('lista');
      if (!id) return;

      this.listaAbierta.set({ id });
      this.vistaActual.set('listas-aerolinea');

      void this.router.navigate([], { queryParams: { lista: null }, replaceUrl: true });
    });
  }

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
    },
    {
      label: 'Rutas (simulación)',
      icon: '⌖',
      route: 'rutas'
    }
  ];

  cambiarVista(vista: string) {
    if (vista === 'inicio' || vista === 'listas-aerolinea' || vista === 'rutas') {
      this.listaAbierta.set({ id: null });
      this.vistaActual.set(vista);
    }
  }
}
