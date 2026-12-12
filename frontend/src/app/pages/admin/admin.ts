import { Component } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Auth } from '../../core/services/auth';
import { Modal } from '../../core/services/modal';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [AgUi, FormsModule],
  templateUrl: './admin.html',
  styleUrl: './admin.scss'
})
export class Admin {

  vistaActual: 'inicio' | 'crear-cuenta' | 'formulario-usuario' | 'formulario-pasajero' = 'inicio';

  tipoUsuario: 'AEROLINEA' | 'AGAPEX' | 'ADMINISTRADORA' | null = null;

  formulario = {
    nombres: '',
    apellidos: '',
    email: '',
    password: '',
    area_id: '',
    grupo: ''
  };
  areas: { id: string; nombre: string }[] = [];
  gruposDisponibles: string[] = [];
  roles: { id: string; nombre: string }[] = [];
  
  formularioPasajero = {
    telefono: '',
    direccion: '',
    enlace_mapa: '',
    referencia: '',
    cargo: ''
  };


  constructor(
    private readonly http: HttpClient,
    private readonly auth: Auth,
    private readonly modal: Modal
  ) {}

  desktopNavItems = [
    {
      label: 'Inicio',
      icon: '⌂',
      route: 'inicio'
    },
    {
      label: 'Crear cuenta',
      icon: '⊕',
      route: 'crear-cuenta'
    }
  ];

  cambiarVista(vista: string) {
    if (vista === 'inicio' || vista === 'crear-cuenta') {
      this.vistaActual = vista;
    }
  }

  abrirFormulario(tipo: 'AEROLINEA' | 'AGAPEX' | 'ADMINISTRADORA') {
    this.tipoUsuario = tipo;

    this.formulario = { nombres: '', apellidos: '', email: '', password: '', area_id: '', grupo: '' };

    this.vistaActual = 'formulario-usuario';
    this.cargarRoles();

    if (tipo === 'AEROLINEA') {
      this.cargarAreas();
    }
  }

  registroPasajero() {
    this.formulario = {
      nombres: '',
      apellidos: '',
      email: '',
      password: '',
      area_id: '',
      grupo: ''
    };

    this.formularioPasajero = {
      telefono: '',
      direccion: '',
      enlace_mapa: '',
      referencia: '',
      cargo: ''
    };

    this.areas = [];
    this.gruposDisponibles = [];

    this.vistaActual = 'formulario-pasajero';

    this.cargarAreas();
  }

  volverACuentas() {
    this.vistaActual = 'crear-cuenta';
  }


  async cargarAreas() {
    try {
      const { data, error } = await this.auth.getSession();

      if (error || !data.session) {
        console.error('No hay una sesión activa');
        return;
      }

      this.areas = await firstValueFrom(
        this.http.get<{ id: string; nombre: string }[]>(
          'http://localhost:3000/users/areas',
          {
            headers: {
              Authorization: `Bearer ${data.session.access_token}`
            }
          }
        )
      );
    } catch (error) {
      console.error('Error al cargar las áreas:', error);
    }
  }

  actualizarGrupos() {
    this.formulario.grupo = '';

    const areaSeleccionada = this.areas.find(
      area => area.id === this.formulario.area_id
    );

    const gruposPorArea: Record<string, string[]> = {
      'Tráfico': ['A', 'B', 'C'],
      'Mantenimiento': ['A', 'B', 'C', 'D'],
      'Administración': ['A'],
      'Carga': ['A'],
      'Rampa': ['A']
    };

    this.gruposDisponibles = areaSeleccionada ? gruposPorArea[areaSeleccionada.nombre] ?? [] : [];
  }

  async cargarRoles() {
    try {
      const { data, error } = await this.auth.getSession();

      if (error || !data.session) {
        console.error('No hay una sesión activa');
        return;
      }

      this.roles = await firstValueFrom(
        this.http.get<{ id: string; nombre: string }[]>(
          'http://localhost:3000/users/roles',
          {
            headers: {
              Authorization: `Bearer ${data.session.access_token}`
            }
          }
        )
      );

    } catch (error) {
      console.error('Error al cargar los roles:', error);
    }
  }

  async registrarUsuario() {
    try {
      if (!this.tipoUsuario) {
        return;
      }

      const rolPorTipo = {
        AEROLINEA: 'RESPONSABLE_AEROLINEA',
        AGAPEX: 'PLANIFICADOR',
        ADMINISTRADORA: 'ADMINISTRADORA'
      };
      const nombreRol = rolPorTipo[this.tipoUsuario];
      const rol = this.roles.find(r => r.nombre === nombreRol);

      if (!rol) {
        this.modal.error('No se encontró el rol correspondiente.');
        return;
      }

      const { data, error } = await this.auth.getSession();

      if (error || !data.session) {
        this.modal.error('Tu sesión terminó. Vuelve a iniciar sesión.', 'Sesión no válida');
        return;
      }

      const datosUsuario = {
        nombres: this.formulario.nombres.trim(),
        apellidos: this.formulario.apellidos.trim(),
        email: this.formulario.email.trim(),
        password: this.formulario.password,
        rol_id: rol.id,
        ...(this.tipoUsuario === 'AEROLINEA'
          ? {
              area_id: this.formulario.area_id,
              grupo: this.formulario.grupo
            }
          : {})
      };

      const respuesta = await firstValueFrom(
        this.http.post<{ mensaje?: string }>(
          'http://localhost:3000/users',
          datosUsuario,
          {
            headers: {
              Authorization: `Bearer ${data.session.access_token}`
            }
          }
        )
      );

      this.modal.exito(respuesta.mensaje ?? 'Usuario registrado correctamente.', 'Cuenta creada');

      this.formulario = {
        nombres: '',
        apellidos: '',
        email: '',
        password: '',
        area_id: '',
        grupo: ''
      };

      this.volverACuentas();

    } catch (error: any) {
      console.error('Error al registrar usuario:', error);

      const mensaje = error?.error?.message;
      this.modal.error(
        Array.isArray(mensaje)
          ? mensaje.join(', ')
          : typeof mensaje === 'string'
            ? mensaje
            : 'No se pudo registrar el usuario.',
        'No se pudo registrar'
      );
    }
  }

  registrarFormulario() {
    if (this.vistaActual === 'formulario-pasajero') {
      this.registrarPasajero();
      return;
    }

    this.registrarUsuario();
  }


  async registrarPasajero() {
    try {
      const { data, error } = await this.auth.getSession();

      if (error || !data.session) {
        this.modal.error('Tu sesión terminó. Vuelve a iniciar sesión.', 'Sesión no válida');
        return;
      }

      const datosPasajero = {
        nombres: this.formulario.nombres.trim(),
        apellidos: this.formulario.apellidos.trim(),
        email: this.formulario.email.trim(),
        password: this.formulario.password,

        telefono: this.formularioPasajero.telefono.trim(),
        direccion: this.formularioPasajero.direccion.trim(),
        enlace_mapa: this.formularioPasajero.enlace_mapa.trim(),
        referencia: this.formularioPasajero.referencia.trim(),

        area_id: this.formulario.area_id,
        grupo: this.formulario.grupo,
        cargo: this.areas.find( area => area.id === this.formulario.area_id )?.nombre ?? ''
      };

      const respuesta = await firstValueFrom(
        this.http.post<{ mensaje?: string }>(
          'http://localhost:3000/users/pasajeros',
          datosPasajero,
          {
            headers: {
              Authorization: `Bearer ${data.session.access_token}`
            }
          }
        )
      );

      this.modal.exito(respuesta.mensaje ?? 'Pasajero registrado correctamente.', 'Pasajero registrado');

      this.formulario = {
        nombres: '',
        apellidos: '',
        email: '',
        password: '',
        area_id: '',
        grupo: ''
      };

      this.formularioPasajero = {
        telefono: '',
        direccion: '',
        enlace_mapa: '',
        referencia: '',
        cargo: ''
      };

      this.volverACuentas();

    } catch (error: any) {
      console.error('Error al registrar pasajero:', error);

      const mensaje = error?.error?.message;

      this.modal.error(
        Array.isArray(mensaje)
          ? mensaje.join(', ')
          : typeof mensaje === 'string'
            ? mensaje
            : 'No se pudo registrar el pasajero.',
        'No se pudo registrar'
      );
    }
  }
}
