import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';
import { AgNotificaciones } from '../../shared/components/ag-notificaciones/ag-notificaciones';
import { MiPerfil } from '../../features/perfil/mi-perfil/mi-perfil';

interface Seccion {
  titulo: string;
  icono: string;
  vacio: string;
  detalle: string;
}

@Component({
  selector: 'app-driver',
  standalone: true,
  imports: [AgUi, RouterLink, AgNotificaciones, MiPerfil],
  templateUrl: './driver.html',
  styleUrl: './driver.scss'
})
export class Driver {
  private readonly route = inject(ActivatedRoute);

  navItems = [
    { label: 'Inicio', icon: 'home', route: '/driver' },
    { label: 'Mis carreras', icon: 'directions_bus', route: '/driver/carreras' },
    { label: 'Recorridos', icon: 'route', route: '/driver/recorridos' },
    { label: 'Perfil', icon: 'person', route: '/driver/perfil' }
  ];

  tarjetas = [
    { ruta: '/driver/carreras', icono: 'directions_bus', titulo: 'Mis carreras', texto: 'Consulta tus servicios asignados' },
    { ruta: '/driver/proximo', icono: 'calendar_month', titulo: 'Próximo servicio', texto: 'Revisa el siguiente transporte' },
    { ruta: '/driver/recorridos', icono: 'pin_drop', titulo: 'Recorridos', texto: 'Ver paradas y ruta del servicio' },
    { ruta: '/driver/notificaciones', icono: 'notifications', titulo: 'Notificaciones', texto: 'Asignaciones, cambios y cancelaciones' }
  ];

  private readonly secciones: Record<string, Seccion> = {
    carreras: {
      titulo: 'Mis carreras',
      icono: 'directions_bus',
      vacio: 'Aún no tienes carreras asignadas',
      detalle: 'Cuando la Planificadora AGAPEX te asigne un servicio, aparecerá aquí con su fecha, turno y pasajeros.'
    },
    proximo: {
      titulo: 'Próximo servicio',
      icono: 'calendar_month',
      vacio: 'No tienes un próximo servicio',
      detalle: 'Aquí verás la hora, el punto de partida y los pasajeros de tu siguiente transporte.'
    },
    recorridos: {
      titulo: 'Recorridos',
      icono: 'route',
      vacio: 'Aún no hay recorridos',
      detalle: 'Aquí verás las paradas y la ruta del servicio en el mapa.'
    },
    notificaciones: {
      titulo: 'Notificaciones',
      icono: 'notifications',
      vacio: 'No tienes notificaciones',
      detalle: 'Te avisaremos cuando tengas asignaciones, cambios o cancelaciones.'
    },
    perfil: {
      titulo: 'Mi perfil',
      icono: 'person',
      vacio: '',
      detalle: ''
    }
  };

  private readonly clave = toSignal(
    this.route.paramMap.pipe(map(p => p.get('seccion'))),
    { initialValue: null }
  );

  readonly esNotificaciones = computed(() => this.clave() === 'notificaciones');

  readonly esPerfil = computed(() => this.clave() === 'perfil');

  readonly seccion = computed(() => {
    const clave = this.clave();
    return clave ? this.secciones[clave] ?? null : null;
  });
}
