import { Component, signal } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Auth } from '../../core/services/auth';
import { Modal } from '../../core/services/modal';
import { CuentaDetalle, Cuentas } from '../../core/services/cuentas';
import { ListasTransporte } from '../../core/services/listas-transporte';
import { CuentasLista } from '../../features/cuentas/cuentas-lista/cuentas-lista';

type Vista = 'inicio' | 'crear-cuenta' | 'cuentas' | 'formulario-usuario' | 'formulario-pasajero' | 'formulario-conductor';

const GRUPOS_POR_AREA: Record<string, string[]> = {
  'Tráfico': ['A', 'B', 'C'],
  'Mantenimiento': ['A', 'B', 'C', 'D'],
  'Administración': ['A'],
  'Carga': ['A'],
  'Rampa': ['A']
};

export function leerCoordenadas(
  texto: string
): { latitud: number; longitud: number } | null | 'INVALIDAS' {
  const limpio = texto.trim();
  if (!limpio) return null;

  const partes = limpio.split(/[,;\s]+/).filter(Boolean);
  if (partes.length !== 2) return 'INVALIDAS';

  const latitud = Number(partes[0]);
  const longitud = Number(partes[1]);
  const valido =
    Number.isFinite(latitud) && Number.isFinite(longitud) &&
    latitud >= -90 && latitud <= 90 && longitud >= -180 && longitud <= 180;

  return valido ? { latitud, longitud } : 'INVALIDAS';
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [AgUi, FormsModule, CuentasLista],
  templateUrl: './admin.html',
  styleUrl: './admin.scss'
})
export class Admin {

  private readonly vista = signal<Vista>('inicio');

  get vistaActual(): Vista {
    return this.vista();
  }

  set vistaActual(vista: Vista) {
    this.vista.set(vista);
  }

  readonly guardando = signal(false);
  editandoId: string | null = null;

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
  
  readonly tiposVehiculo = [
    { valor: 'MOVIL', nombre: 'Móvil' },
    { valor: 'BUS', nombre: 'Bus' },
    { valor: 'VAGONETA', nombre: 'Vagoneta' },
    { valor: 'COASTER', nombre: 'Coaster' }
  ];

  formularioConductor = {
    telefono: '',
    tipo: '',
    licencia_numero: '',
    licencia_vence: ''
  };

  formularioPasajero = {
    telefono: '',
    direccion: '',
    enlace_mapa: '',
    coordenadas: '',
    referencia: '',
    cargo: ''
  };


  constructor(
    private readonly http: HttpClient,
    private readonly auth: Auth,
    private readonly modal: Modal,
    private readonly cuentas: Cuentas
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
    },
    {
      label: 'Cuentas',
      icon: '☰',
      route: 'cuentas'
    }
  ];

  cambiarVista(vista: string) {
    if (vista === 'inicio' || vista === 'crear-cuenta' || vista === 'cuentas') {
      this.editandoId = null;
      this.vistaActual = vista;
    }
  }

  abrirFormulario(tipo: 'AEROLINEA' | 'AGAPEX' | 'ADMINISTRADORA') {
    this.editandoId = null;
    this.tipoUsuario = tipo;

    this.formulario = { nombres: '', apellidos: '', email: '', password: '', area_id: '', grupo: '' };

    this.vistaActual = 'formulario-usuario';
    this.cargarRoles();

    if (tipo === 'AEROLINEA') {
      this.cargarAreas();
    }
  }

  registroConductor() {
    this.editandoId = null;
    this.formulario = { nombres: '', apellidos: '', email: '', password: '', area_id: '', grupo: '' };
    this.formularioConductor = { telefono: '', tipo: '', licencia_numero: '', licencia_vence: '' };
    this.vistaActual = 'formulario-conductor';
  }

  registroPasajero() {
    this.editandoId = null;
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
      coordenadas: '',
      referencia: '',
      cargo: ''
    };

    this.areas = [];
    this.gruposDisponibles = [];

    this.vistaActual = 'formulario-pasajero';

    this.cargarAreas();
  }

  volverACuentas() {
    this.vistaActual = this.editandoId ? 'cuentas' : 'crear-cuenta';
    this.editandoId = null;
  }

  async editarCuenta(id: string) {
    try {
      const cuenta = await this.cuentas.obtener(id);

      if (cuenta.rol === 'RESPONSABLE_AEROLINEA' || cuenta.rol === 'PASAJERO') {
        await this.cargarAreas();
      }

      this.llenarFormulario(cuenta);
    } catch (error) {
      this.modal.error(ListasTransporte.mensajeError(error, 'No se pudo abrir la cuenta.'));
    }
  }

  private llenarFormulario(cuenta: CuentaDetalle) {
    this.editandoId = cuenta.id;
    this.formulario = {
      nombres: cuenta.nombres,
      apellidos: cuenta.apellidos,
      email: cuenta.email,
      password: '',
      area_id: cuenta.area_id ?? '',
      grupo: cuenta.grupo ?? ''
    };

    if (cuenta.rol === 'CONDUCTOR') {
      this.formularioConductor = {
        telefono: cuenta.conductor?.telefono ?? '',
        tipo: cuenta.conductor?.tipo ?? '',
        licencia_numero: cuenta.conductor?.licencia_numero ?? '',
        licencia_vence: cuenta.conductor?.licencia_vence ?? ''
      };
      this.vistaActual = 'formulario-conductor';
      return;
    }

    if (cuenta.rol === 'PASAJERO') {
      const p = cuenta.pasajero;
      this.formularioPasajero = {
        telefono: p?.telefono ?? '',
        direccion: p?.direccion ?? '',
        enlace_mapa: p?.enlace_mapa ?? '',
        coordenadas: p?.latitud != null && p.longitud != null ? `${p.latitud}, ${p.longitud}` : '',
        referencia: p?.referencia ?? '',
        cargo: ''
      };
      this.vistaActual = 'formulario-pasajero';
      return;
    }

    this.tipoUsuario =
      cuenta.rol === 'RESPONSABLE_AEROLINEA' ? 'AEROLINEA' : cuenta.rol === 'PLANIFICADOR' ? 'AGAPEX' : 'ADMINISTRADORA';
    this.gruposDisponibles = this.gruposDelArea();
    this.vistaActual = 'formulario-usuario';
  }

  async guardarCambios() {
    if (!this.editandoId || this.guardando()) return;

    const coordenadas = leerCoordenadas(this.formularioPasajero.coordenadas);
    const esPasajero = this.vistaActual === 'formulario-pasajero';

    if (esPasajero && coordenadas === 'INVALIDAS') {
      this.modal.error(
        'Escribe la latitud y la longitud separadas por coma, por ejemplo: -17.783300, -63.182100',
        'Coordenadas no válidas'
      );
      return;
    }

    const { nombres, apellidos, email, area_id, grupo } = this.formulario;
    const { telefono, direccion, enlace_mapa, referencia } = this.formularioPasajero;
    const ubicacion = coordenadas === 'INVALIDAS' ? null : coordenadas;

    const datos = {
      nombres,
      apellidos,
      email,
      ...(esPasajero || (this.vistaActual === 'formulario-usuario' && this.tipoUsuario === 'AEROLINEA')
        ? { area_id, grupo }
        : {}),
      ...(this.vistaActual === 'formulario-conductor' ? this.formularioConductor : {}),
      ...(esPasajero
        ? {
            telefono,
            direccion,
            enlace_mapa,
            referencia,
            latitud: ubicacion?.latitud ?? null,
            longitud: ubicacion?.longitud ?? null
          }
        : {})
    };

    this.guardando.set(true);
    try {
      const { mensaje } = await this.cuentas.actualizar(this.editandoId, datos);
      this.modal.exito(mensaje, 'Cambios guardados');
      this.volverACuentas();
    } catch (error) {
      this.modal.error(ListasTransporte.mensajeError(error, 'No se pudieron guardar los cambios.'), 'No se pudo guardar');
    } finally {
      this.guardando.set(false);
    }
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

    this.gruposDisponibles = this.gruposDelArea();
  }

  private gruposDelArea(): string[] {
    const area = this.areas.find(a => a.id === this.formulario.area_id);
    return area ? GRUPOS_POR_AREA[area.nombre] ?? [] : [];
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
    if (this.editandoId) {
      this.guardarCambios();
      return;
    }

    if (this.vistaActual === 'formulario-pasajero') {
      this.registrarPasajero();
      return;
    }

    if (this.vistaActual === 'formulario-conductor') {
      this.registrarConductor();
      return;
    }

    this.registrarUsuario();
  }


  async registrarPasajero() {
    const coordenadas = leerCoordenadas(this.formularioPasajero.coordenadas);
    if (coordenadas === 'INVALIDAS') {
      this.modal.error(
        'Escribe la latitud y la longitud separadas por coma, por ejemplo: -17.783300, -63.182100',
        'Coordenadas no válidas'
      );
      return;
    }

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
        latitud: coordenadas?.latitud ?? null,
        longitud: coordenadas?.longitud ?? null,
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
        coordenadas: '',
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

  async registrarConductor() {
    try {
      const { data, error } = await this.auth.getSession();

      if (error || !data.session) {
        this.modal.error('Tu sesión terminó. Vuelve a iniciar sesión.', 'Sesión no válida');
        return;
      }

      const datosConductor = {
        nombres: this.formulario.nombres.trim(),
        apellidos: this.formulario.apellidos.trim(),
        email: this.formulario.email.trim(),
        password: this.formulario.password,
        telefono: this.formularioConductor.telefono.trim(),
        tipo: this.formularioConductor.tipo,
        licencia_numero: this.formularioConductor.licencia_numero.trim(),
        licencia_vence: this.formularioConductor.licencia_vence || undefined
      };

      const respuesta = await firstValueFrom(
        this.http.post<{ mensaje?: string }>(
          'http://localhost:3000/users/conductores',
          datosConductor,
          {
            headers: {
              Authorization: `Bearer ${data.session.access_token}`
            }
          }
        )
      );

      this.modal.exito(respuesta.mensaje ?? 'Conductor registrado correctamente.', 'Conductor registrado');
      this.volverACuentas();

    } catch (error: any) {
      console.error('Error al registrar conductor:', error);

      const mensaje = error?.error?.message;

      this.modal.error(
        Array.isArray(mensaje)
          ? mensaje.join(', ')
          : typeof mensaje === 'string'
            ? mensaje
            : 'No se pudo registrar el conductor.',
        'No se pudo registrar'
      );
    }
  }
}
