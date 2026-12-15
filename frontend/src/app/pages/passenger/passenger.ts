import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';
import { AgNotificaciones } from '../../shared/components/ag-notificaciones/ag-notificaciones';
import { MiPerfil } from '../../features/perfil/mi-perfil/mi-perfil';
import { ModoRegistro, RegistroServicio } from '../../features/registros/registro-servicio';

interface Seccion {
  titulo: string;
  icono: string;
  vacio: string;
  detalle: string;
  registro?: ModoRegistro;
}

@Component({
  selector: 'app-passenger',
  standalone: true,
  imports: [AgUi, RouterLink, AgNotificaciones, MiPerfil, RegistroServicio],
  templateUrl: './passenger.html',
  styleUrl: './passenger.scss'
})
export class Passenger {
  private readonly route = inject(ActivatedRoute);

  navItems = [
    { label: 'Inicio', icon: 'home', route: '/passenger' },
    { label: 'Transporte', icon: 'directions_car', route: '/passenger/transporte' },
    { label: 'Servicios', icon: 'format_list_bulleted', route: '/passenger/servicios' },
    { label: 'Perfil', icon: 'person', route: '/passenger/perfil' }
  ];

  opciones = [
    { ruta: '/passenger/transporte', icono: 'calendar_month', color: 'lila', titulo: 'Mi próximo transporte', texto: 'Consulta tu servicio asignado.' },
    { ruta: '/passenger/servicios', icono: 'checklist', color: 'azul', titulo: 'Mis servicios', texto: 'Revisa el historial de tus servicios y firmas.' },
    { ruta: '/passenger/registrar', icono: 'edit', color: 'verde', titulo: 'Registrar servicio', texto: 'Registra y firma el servicio que utilizaste.' },
    { ruta: '/passenger/notificaciones', icono: 'notifications', color: 'naranja', titulo: 'Notificaciones', texto: 'Avisos sobre tus transportes y cambios.' }
  ];

  private readonly secciones: Record<string, Seccion> = {
    transporte: {
      titulo: 'Mi próximo transporte',
      icono: 'calendar_month',
      vacio: 'Aún no tienes un transporte asignado',
      detalle: 'Cuando se programe tu servicio, verás aquí la hora de recojo, el conductor y el vehículo.'
    },
    servicios: {
      titulo: 'Mis servicios',
      icono: 'checklist',
      vacio: 'Todavía no tienes servicios',
      detalle: 'Aquí aparecerá el historial de los servicios que utilizaste y sus firmas.',
      registro: 'historial'
    },
    registrar: {
      titulo: 'Registrar servicio',
      icono: 'edit',
      vacio: 'No hay servicios por registrar',
      detalle: 'Cuando termine un servicio, podrás confirmarlo y firmarlo desde aquí.',
      registro: 'formulario'
    },
    notificaciones: {
      titulo: 'Notificaciones',
      icono: 'notifications',
      vacio: 'No tienes notificaciones',
      detalle: 'Te avisaremos sobre tus transportes, cambios y cancelaciones.'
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
