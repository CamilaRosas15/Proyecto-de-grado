import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Auth } from '../../../core/services/auth';
import { Cuentas, DatosContacto, Perfil, Punto, ROL_LABEL } from '../../../core/services/cuentas';
import { ListasTransporte, formatearFecha } from '../../../core/services/listas-transporte';
import { Modal } from '../../../core/services/modal';
import { ElegirPunto } from '../elegir-punto/elegir-punto';

const MINIMO_PASSWORD = 8;

const VEHICULO_LABEL: Record<string, string> = {
  MOVIL: 'Móvil',
  BUS: 'Bus',
  VAGONETA: 'Vagoneta',
  COASTER: 'Coaster',
};

@Component({
  selector: 'app-mi-perfil',
  standalone: true,
  imports: [FormsModule, ElegirPunto],
  templateUrl: './mi-perfil.html',
  styleUrl: './mi-perfil.scss',
})
export class MiPerfil implements OnInit {
  readonly perfil = signal<Perfil | null>(null);
  readonly cargando = signal(false);
  readonly error = signal('');

  readonly telefono = signal('');
  readonly direccion = signal('');
  readonly referencia = signal('');
  readonly punto = signal<Punto | null>(null);
  readonly guardandoContacto = signal(false);

  readonly passwordActual = signal('');
  readonly passwordNueva = signal('');
  readonly passwordRepetida = signal('');
  readonly guardandoPassword = signal(false);

  readonly esPasajero = computed(() => this.perfil()?.rol === 'PASAJERO');
  readonly tieneContacto = computed(() => this.esPasajero() || this.perfil()?.rol === 'CONDUCTOR');

  readonly datos = computed(() => {
    const p = this.perfil();
    if (!p) return [];

    const filas: { nombre: string; valor: string | null | undefined }[] = [
      { nombre: 'Nombre completo', valor: `${p.nombres} ${p.apellidos}` },
      { nombre: 'Correo', valor: p.email },
      { nombre: 'Rol', valor: ROL_LABEL[p.rol] ?? p.rol },
    ];

    if (p.rol === 'RESPONSABLE_AEROLINEA' || p.rol === 'PASAJERO') {
      filas.push({ nombre: 'Área', valor: p.area_nombre }, { nombre: 'Grupo', valor: p.grupo });
    }

    if (p.rol === 'CONDUCTOR') {
      const c = p.conductor;
      filas.push(
        { nombre: 'Vehículo', valor: c?.tipo ? VEHICULO_LABEL[c.tipo] ?? c.tipo : null },
        { nombre: 'Número de licencia', valor: c?.licencia_numero },
        { nombre: 'Vencimiento de la licencia', valor: c?.licencia_vence ? formatearFecha(c.licencia_vence) : null },
      );
    }

    return filas;
  });

  constructor(
    private readonly cuentas: Cuentas,
    private readonly auth: Auth,
    private readonly modal: Modal,
  ) {}

  async ngOnInit() {
    await this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      const perfil = await this.cuentas.miPerfil();
      this.perfil.set(perfil);
      this.telefono.set(perfil.conductor?.telefono ?? perfil.pasajero?.telefono ?? '');
      this.direccion.set(perfil.pasajero?.direccion ?? '');
      this.referencia.set(perfil.pasajero?.referencia ?? '');
      this.punto.set(this.puntoGuardado());
    } catch (error) {
      this.error.set(ListasTransporte.mensajeError(error, 'No se pudo cargar tu perfil.'));
    } finally {
      this.cargando.set(false);
    }
  }

  async guardarContacto() {
    if (this.guardandoContacto()) return;

    const datos: DatosContacto = { telefono: this.telefono().trim() };

    if (this.esPasajero()) {
      const ubicacion = await this.revisarDireccion();
      if (!ubicacion) return;
      Object.assign(datos, ubicacion);
    }

    this.guardandoContacto.set(true);
    try {
      const { mensaje } = await this.cuentas.actualizarMiPerfil(datos);
      this.perfil.update(p => p?.pasajero ? { ...p, pasajero: { ...p.pasajero, ...datos } } : p);
      this.modal.exito(mensaje, 'Cambios guardados');
    } catch (error) {
      this.modal.error(ListasTransporte.mensajeError(error, 'No se pudieron guardar tus datos.'), 'No se pudo guardar');
    } finally {
      this.guardandoContacto.set(false);
    }
  }

  private async revisarDireccion(): Promise<Omit<DatosContacto, 'telefono'> | null> {
    const direccion = this.direccion().trim();
    const punto = this.punto();

    if (!direccion || !punto) {
      this.modal.error(
        direccion ? 'Marca en el mapa el punto donde te recogerán.' : 'Escribe tu dirección.',
        'Falta un dato',
      );
      return null;
    }

    const guardado = this.puntoGuardado();
    const mismoPunto = guardado?.latitud === punto.latitud && guardado.longitud === punto.longitud;

    if (mismoPunto && direccion !== this.perfil()?.pasajero?.direccion) {
      const confirmado = await this.modal.confirmar(
        'Cambiaste la dirección, pero el punto del mapa sigue en el mismo lugar. El conductor irá a ese punto.',
        '¿El punto es correcto?',
        'Sí, guardar',
        'Revisar el mapa',
      );
      if (!confirmado) return null;
    }

    return { direccion, referencia: this.referencia().trim(), ...punto };
  }

  private puntoGuardado(): Punto | null {
    const p = this.perfil()?.pasajero;
    return p?.latitud != null && p.longitud != null
      ? { latitud: Number(p.latitud), longitud: Number(p.longitud) }
      : null;
  }

  async cambiarPassword() {
    const email = this.perfil()?.email;
    if (!email || this.guardandoPassword()) return;

    const problema = this.revisarPassword();
    if (problema) {
      this.modal.error(problema, 'Revisa la contraseña');
      return;
    }

    this.guardandoPassword.set(true);
    try {
      const { error } = await this.auth.cambiarPassword(email, this.passwordActual(), this.passwordNueva());

      if (error) {
        this.modal.error(this.mensajePassword(error.code), 'No se pudo cambiar');
        return;
      }

      this.passwordActual.set('');
      this.passwordNueva.set('');
      this.passwordRepetida.set('');
      this.modal.exito('Usa tu nueva contraseña la próxima vez que ingreses.', 'Contraseña cambiada');
    } catch {
      this.modal.error(this.mensajePassword(), 'No se pudo cambiar');
    } finally {
      this.guardandoPassword.set(false);
    }
  }

  private revisarPassword(): string | null {
    if (!this.passwordActual()) return 'Escribe tu contraseña actual.';
    if (this.passwordNueva().length < MINIMO_PASSWORD) {
      return `La nueva contraseña debe tener al menos ${MINIMO_PASSWORD} caracteres.`;
    }
    if (this.passwordNueva() !== this.passwordRepetida()) return 'Las contraseñas nuevas no coinciden.';
    if (this.passwordNueva() === this.passwordActual()) return 'La nueva contraseña debe ser distinta de la actual.';
    return null;
  }

  private mensajePassword(codigo?: string): string {
    if (codigo === 'invalid_credentials') return 'La contraseña actual no es correcta.';
    if (codigo === 'weak_password') return 'La nueva contraseña es muy fácil de adivinar. Prueba con otra.';
    if (codigo === 'over_request_rate_limit') return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
    return 'No se pudo cambiar la contraseña. Inténtalo nuevamente.';
  }
}
