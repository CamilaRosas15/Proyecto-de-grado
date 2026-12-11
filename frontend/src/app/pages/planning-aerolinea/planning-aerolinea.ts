
import { Component, ChangeDetectorRef } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Auth } from '../../core/services/auth';

@Component({
  selector: 'app-planning-aerolinea',
  standalone: true,
  imports: [AgUi],
  templateUrl: './planning-aerolinea.html',
  styleUrl: './planning-aerolinea.scss'
})
export class PlanningAerolinea {

  vistaActual: 'inicio' | 'crear-lista' = 'inicio';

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
    }
  ];
 
  cambiarVista(vista: string) {
    if (vista === 'inicio' || vista === 'crear-lista') {
      this.vistaActual = vista;

      if (vista === 'crear-lista') {
        this.cargarPasajeros();
      }
    }
  }

  pasajeros: any[] = [];
  cargandoPasajeros = false;
  errorPasajeros = '';

  constructor(
    private readonly http: HttpClient,
    private readonly auth: Auth,
    private readonly cdr: ChangeDetectorRef
  ) {}

  async cargarPasajeros() {
    this.cargandoPasajeros = true;
    this.errorPasajeros = '';

    try {
      const { data } = await this.auth.getSession();

      if (!data.session) {
        this.errorPasajeros = 'No hay una sesión activa.';
        return;
      }

      this.pasajeros = await firstValueFrom(
        this.http.get<any[]>(
          'http://localhost:3000/users/pasajeros/mi-grupo',
          {
            headers: {
              Authorization: `Bearer ${data.session.access_token}`
            }
          }
        )
      );

      console.log('Pasajeros de mi grupo:', this.pasajeros);

    } catch (error) {
      console.error('Error al consultar pasajeros:', error);
      this.errorPasajeros = 'No se pudieron cargar los pasajeros.';
    } finally {
        this.cargandoPasajeros = false;
        this.cdr.markForCheck();
    }
  }
}
