import { Component, signal } from '@angular/core';
import { AgUi } from '../../shared/components/ag-ui/ag-ui';
import { FormsModule } from '@angular/forms';
import { Modal } from '../../core/services/modal';
import { CuentaDetalle, Cuentas, RutaRegistro, VEHICULO_LABEL } from '../../core/services/cuentas';
import { ListasTransporte } from '../../core/services/listas-transporte';
import { RegistroServicio } from '../../features/registros/registro-servicio';
import { CuentasLista } from '../../features/cuentas/cuentas-lista/cuentas-lista';

type VistaFormulario = 'formulario-usuario' | 'formulario-pasajero' | 'formulario-conductor';
type Vista = 'inicio' | 'crear-cuenta' | 'cuentas' | 'registros' | VistaFormulario;
type TipoUsuario = 'AEROLINEA' | 'AGAPEX' | 'ADMINISTRADORA';

const ROL_POR_TIPO: Record<TipoUsuario, string> = {
  AEROLINEA: 'RESPONSABLE_AEROLINEA',
  AGAPEX: 'PLANIFICADOR',
  ADMINISTRADORA: 'ADMINISTRADORA'
};

const RUTA_REGISTRO: Record<VistaFormulario, RutaRegistro> = {
  'formulario-usuario': '',
  'formulario-pasajero': '/pasajeros',
  'formulario-conductor': '/conductores'
};

const formularioVacio = () => ({ nombres: '', apellidos: '', email: '', password: '', area_id: '', grupo: '' });

const conductorVacio = () => ({ telefono: '', tipo: '', licencia_numero: '', licencia_vence: '' });

const pasajeroVacio = () => ({ telefono: '', direccion: '', enlace_mapa: '', coordenadas: '', referencia: '' });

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
  imports: [AgUi, FormsModule, CuentasLista, RegistroServicio],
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

  private readonly listaAreas = signal<{ id: string; nombre: string }[]>([]);

  get areas() {
    return this.listaAreas();
  }

  set areas(areas: { id: string; nombre: string }[]) {
    this.listaAreas.set(areas);
  }

  readonly guardando = signal(false);
  editandoId: string | null = null;

  tipoUsuario: TipoUsuario | null = null;

  formulario = formularioVacio();
  formularioConductor = conductorVacio();
  formularioPasajero = pasajeroVacio();

  gruposDisponibles: string[] = [];
  roles: { id: string; nombre: string }[] = [];
  
  readonly tiposVehiculo = Object.entries(VEHICULO_LABEL).map(([valor, nombre]) => ({ valor, nombre }));

  constructor(
    private readonly modal: Modal,
    private readonly cuentas: Cuentas,
    private readonly listas: ListasTransporte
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
    },
    {
      label: 'Registros',
      icon: '✎',
      route: 'registros'
    }
  ];

  cambiarVista(vista: string) {
    if (this.desktopNavItems.some(item => item.route === vista)) {
      this.editandoId = null;
      this.vistaActual = vista as Vista;
    }
  }

  abrirFormulario(tipo: TipoUsuario) {
    this.tipoUsuario = tipo;
    this.abrirRegistro('formulario-usuario');
    this.cargarRoles();

    if (tipo === 'AEROLINEA') {
      this.cargarAreas();
    }
  }

  registroConductor() {
    this.abrirRegistro('formulario-conductor');
  }

  registroPasajero() {
    this.abrirRegistro('formulario-pasajero');
    this.cargarAreas();
  }

  private abrirRegistro(vista: VistaFormulario) {
    this.editandoId = null;
    this.limpiarFormularios();
    this.vistaActual = vista;
  }

  private limpiarFormularios() {
    this.formulario = formularioVacio();
    this.formularioConductor = conductorVacio();
    this.formularioPasajero = pasajeroVacio();
    this.gruposDisponibles = [];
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
        referencia: p?.referencia ?? ''
      };
      this.vistaActual = 'formulario-pasajero';
      return;
    }

    this.tipoUsuario =
      cuenta.rol === 'RESPONSABLE_AEROLINEA' ? 'AEROLINEA' : cuenta.rol === 'PLANIFICADOR' ? 'AGAPEX' : 'ADMINISTRADORA';
    this.gruposDisponibles = this.gruposDelArea();
    this.vistaActual = 'formulario-usuario';
  }

  async guardarFormulario() {
    if (this.guardando()) return;

    const datos = this.editandoId ? this.leerFormulario() : this.leerRegistro();
    if (!datos) return;

    this.guardando.set(true);
    try {
      const { mensaje } = this.editandoId
        ? await this.cuentas.actualizar(this.editandoId, datos)
        : await this.cuentas.registrar(RUTA_REGISTRO[this.vistaActual as VistaFormulario], datos);

      this.modal.exito(mensaje, this.editandoId ? 'Cambios guardados' : 'Cuenta creada');
      this.limpiarFormularios();
      this.volverACuentas();
    } catch (error) {
      this.modal.error(
        ListasTransporte.mensajeError(error, 'No se pudieron guardar los datos de la cuenta.'),
        this.editandoId ? 'No se pudo guardar' : 'No se pudo registrar'
      );
    } finally {
      this.guardando.set(false);
    }
  }

  private leerRegistro(): object | null {
    const datos = this.leerFormulario();
    if (!datos) return null;

    const password = this.formulario.password;

    if (this.vistaActual === 'formulario-pasajero') {
      return { ...datos, password, cargo: this.areaSeleccionada()?.nombre ?? '' };
    }

    if (this.vistaActual === 'formulario-conductor') {
      return { ...datos, password };
    }

    const rol = this.roles.find(r => this.tipoUsuario && r.nombre === ROL_POR_TIPO[this.tipoUsuario]);

    if (!rol) {
      this.modal.error('No se encontró el rol correspondiente.');
      return null;
    }

    return { ...datos, password, rol_id: rol.id };
  }

  private leerFormulario(): object | null {
    const { nombres, apellidos, email, area_id, grupo } = this.formulario;
    const datos = { nombres, apellidos, email };

    if (this.vistaActual === 'formulario-conductor') {
      return { ...datos, ...this.formularioConductor };
    }

    if (this.vistaActual === 'formulario-usuario') {
      return this.tipoUsuario === 'AEROLINEA' ? { ...datos, area_id, grupo } : datos;
    }

    const { coordenadas, ...pasajero } = this.formularioPasajero;
    const punto = leerCoordenadas(coordenadas);

    if (punto === 'INVALIDAS') {
      this.modal.error(
        'Escribe la latitud y la longitud separadas por coma, por ejemplo: -17.783300, -63.182100',
        'Coordenadas no válidas'
      );
      return null;
    }

    return {
      ...datos,
      ...pasajero,
      area_id,
      grupo,
      latitud: punto?.latitud ?? null,
      longitud: punto?.longitud ?? null
    };
  }

  async cargarAreas() {
    try {
      this.areas = await this.listas.getAreas();
    } catch (error) {
      console.error('Error al cargar las áreas:', error);
    }
  }

  actualizarGrupos() {
    this.formulario.grupo = '';

    this.gruposDisponibles = this.gruposDelArea();
  }

  private gruposDelArea(): string[] {
    const area = this.areaSeleccionada();
    return area ? GRUPOS_POR_AREA[area.nombre] ?? [] : [];
  }

  private areaSeleccionada() {
    return this.areas.find(a => a.id === this.formulario.area_id);
  }

  async cargarRoles() {
    try {
      this.roles = await this.cuentas.roles();
    } catch (error) {
      console.error('Error al cargar los roles:', error);
    }
  }
}
