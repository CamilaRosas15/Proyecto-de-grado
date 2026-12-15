import { Component, EventEmitter, OnInit, Output, computed, signal } from '@angular/core';
import { Cuenta, Cuentas, EstadoCuenta, ROL_LABEL } from '../../../core/services/cuentas';
import { ListasTransporte } from '../../../core/services/listas-transporte';
import { Modal } from '../../../core/services/modal';

const FILAS_POR_PAGINA = 50;

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

@Component({
  selector: 'app-cuentas-lista',
  standalone: true,
  imports: [],
  templateUrl: './cuentas-lista.html',
  styleUrl: './cuentas-lista.scss',
})
export class CuentasLista implements OnInit {
  @Output() editar = new EventEmitter<string>();

  readonly rolLabel = ROL_LABEL;
  readonly roles = Object.entries(ROL_LABEL).map(([valor, nombre]) => ({ valor, nombre }));

  cuentas = signal<Cuenta[]>([]);
  cargando = signal(false);
  error = signal('');
  cambiandoId = signal<string | null>(null);
  limite = signal(FILAS_POR_PAGINA);

  filtradas = computed(() => {
    const { texto, rol, estado } = this.servicio.filtros();
    const palabras = normalizar(texto).split(/\s+/).filter(Boolean);

    return this.cuentas().filter(c => {
      const datos = normalizar(`${c.nombres} ${c.apellidos} ${c.email ?? ''}`);
      return (
        (!rol || c.rol === rol) &&
        (!estado || this.estaActiva(c) === (estado === 'ACTIVO')) &&
        palabras.every(p => datos.includes(p))
      );
    });
  });

  visibles = computed(() => this.filtradas().slice(0, this.limite()));

  constructor(
    readonly servicio: Cuentas,
    private readonly modal: Modal,
  ) {}

  async ngOnInit() {
    await this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.cuentas.set(await this.servicio.listar());
    } catch (error) {
      this.error.set(ListasTransporte.mensajeError(error, 'No se pudieron cargar las cuentas.'));
    } finally {
      this.cargando.set(false);
    }
  }

  filtrar(campo: 'texto' | 'rol' | 'estado', event: Event) {
    const valor = (event.target as HTMLInputElement | HTMLSelectElement).value;
    this.servicio.filtros.update(f => ({ ...f, [campo]: valor }));
    this.limite.set(FILAS_POR_PAGINA);
  }

  limpiarFiltros() {
    this.servicio.filtros.set({ texto: '', rol: '', estado: '' });
    this.limite.set(FILAS_POR_PAGINA);
  }

  verMas() {
    this.limite.update(n => n + FILAS_POR_PAGINA);
  }

  estaActiva(cuenta: Cuenta): boolean {
    return cuenta.estado === 'ACTIVO';
  }

  async cambiarEstado(cuenta: Cuenta) {
    const activa = this.estaActiva(cuenta);
    const nombre = `${cuenta.nombres} ${cuenta.apellidos}`;
    const confirmado = await this.modal.confirmar(
      activa
        ? `${nombre} ya no podrá ingresar al sistema. Su historial se conserva y puedes reactivar la cuenta después.`
        : `${nombre} podrá volver a ingresar al sistema con su misma cuenta.`,
      activa ? '¿Desactivar la cuenta?' : '¿Reactivar la cuenta?',
      activa ? 'Desactivar' : 'Reactivar',
    );
    if (!confirmado) return;

    const estado: EstadoCuenta = activa ? 'INACTIVO' : 'ACTIVO';
    this.cambiandoId.set(cuenta.id);
    try {
      const { mensaje } = await this.servicio.cambiarEstado(cuenta.id, estado);
      this.cuentas.update(cs => cs.map(c => (c.id === cuenta.id ? { ...c, estado } : c)));
      this.modal.exito(mensaje);
    } catch (error) {
      this.modal.error(ListasTransporte.mensajeError(error, 'No se pudo cambiar el estado de la cuenta.'));
    } finally {
      this.cambiandoId.set(null);
    }
  }
}
