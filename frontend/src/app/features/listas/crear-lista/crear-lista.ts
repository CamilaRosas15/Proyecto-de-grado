import { AgButton } from '../../../shared/components/ag-button/ag-button';
import { Component, EventEmitter, OnInit, Output, computed, signal } from '@angular/core';
import {Area,ListaDetalle,ListasTransporte,PasajeroDisponible,TURNO_LABEL,Turno,formatearFecha,} from '../../../core/services/listas-transporte';

function hoyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-crear-lista',
  standalone: true,
  imports: [AgButton],
  templateUrl: './crear-lista.html',
  styleUrl: './crear-lista.scss',
})
export class CrearLista implements OnInit {
  @Output() volver = new EventEmitter<void>();
  @Output() verLista = new EventEmitter<string>();

  readonly turnos: { valor: Turno; label: string }[] = (Object.keys(TURNO_LABEL) as Turno[]).map(
    valor => ({ valor, label: TURNO_LABEL[valor] }),
  );
  readonly fechaMinima = hoyLocal();
  readonly formatearFecha = formatearFecha;
  readonly turnoLabel = TURNO_LABEL;

  areas = signal<Area[]>([]);
  cargandoAreas = signal(false);
  errorAreas = signal('');
  areaId = signal('');
  grupos = signal<string[]>([]);
  cargandoGrupos = signal(false);
  errorGrupos = signal('');
  grupo = signal('');

  fecha = signal('');
  turno = signal<Turno | ''>('');

  pasajeros = signal<PasajeroDisponible[]>([]);
  consultado = signal(false);
  cargandoPasajeros = signal(false);
  errorPasajeros = signal('');
  seleccionados = signal<Set<string>>(new Set());

  intentoEnviar = signal(false);
  guardando = signal(false);
  errorGuardar = signal('');
  listaCreada = signal<ListaDetalle | null>(null);

  areaNombre = computed(() => this.areas().find(a => a.id === this.areaId())?.nombre ?? '');
  cantidadSeleccionados = computed(() => this.seleccionados().size);
  todosSeleccionados = computed(
    () => this.pasajeros().length > 0 && this.seleccionados().size === this.pasajeros().length,
  );
  algunosSeleccionados = computed(
    () => this.seleccionados().size > 0 && !this.todosSeleccionados(),
  );
  fechaInvalida = computed(() => !!this.fecha() && this.fecha() < this.fechaMinima);

  constructor(private readonly listas: ListasTransporte) {}

  ngOnInit() {
    this.cargarAreas();
  }

  async cargarAreas() {
    this.cargandoAreas.set(true);
    this.errorAreas.set('');
    try {
      this.areas.set(await this.listas.getAreas());
    } catch (error) {
      this.errorAreas.set(ListasTransporte.mensajeError(error, 'No se pudieron cargar las áreas.'));
    } finally {
      this.cargandoAreas.set(false);
    }
  }

  async onAreaChange(event: Event) {
    const id = (event.target as HTMLSelectElement).value;
    this.areaId.set(id);
    this.grupo.set('');
    this.grupos.set([]);
    this.errorGrupos.set('');
    this.reiniciarPasajeros();

    if (!id) return;

    this.cargandoGrupos.set(true);
    try {
      const grupos = await this.listas.getGrupos(id);
      if (this.areaId() === id) this.grupos.set(grupos);
    } catch (error) {
      if (this.areaId() === id) {
        this.errorGrupos.set(ListasTransporte.mensajeError(error, 'No se pudieron cargar los grupos.'));
      }
    } finally {
      if (this.areaId() === id) this.cargandoGrupos.set(false);
    }
  }

  onGrupoChange(event: Event) {
    this.grupo.set((event.target as HTMLSelectElement).value);
    this.reiniciarPasajeros();
  }

  onFechaChange(event: Event) {
    this.fecha.set((event.target as HTMLInputElement).value);
  }

  onTurnoChange(event: Event) {
    this.turno.set((event.target as HTMLSelectElement).value as Turno | '');
  }

  async consultarPersonal() {
    if (!this.areaId() || !this.grupo()) {
      this.intentoEnviar.set(true);
      return;
    }

    const areaId = this.areaId();
    const grupo = this.grupo();

    this.cargandoPasajeros.set(true);
    this.errorPasajeros.set('');
    this.seleccionados.set(new Set());
    this.listaCreada.set(null);

    try {
      const pasajeros = await this.listas.getPasajeros(areaId, grupo);
      if (this.areaId() !== areaId || this.grupo() !== grupo) return;
      pasajeros.sort((a, b) => this.nombreCompleto(a).localeCompare(this.nombreCompleto(b), 'es'));
      this.pasajeros.set(pasajeros);
      this.consultado.set(true);
    } catch (error) {
      this.errorPasajeros.set(
        ListasTransporte.mensajeError(error, 'No se pudieron consultar los pasajeros.'),
      );
    } finally {
      this.cargandoPasajeros.set(false);
    }
  }

  nombreCompleto(p: PasajeroDisponible): string {
    const u = p.pasajeros?.usuarios;
    return `${u?.nombres ?? ''} ${u?.apellidos ?? ''}`.trim();
  }

  estaSeleccionado(id: string) {
    return this.seleccionados().has(id);
  }

  toggle(id: string) {
    const s = new Set(this.seleccionados());
    s.has(id) ? s.delete(id) : s.add(id);
    this.seleccionados.set(s);
    this.errorGuardar.set('');
  }

  toggleTodos() {
    this.seleccionados.set(
      this.todosSeleccionados() ? new Set() : new Set(this.pasajeros().map(p => p.pasajero_id)),
    );
    this.errorGuardar.set('');
  }

  async crearLista() {
    this.intentoEnviar.set(true);
    this.errorGuardar.set('');

    if (!this.areaId() || !this.grupo() || !this.fecha() || !this.turno() || this.fechaInvalida()) {
      this.errorGuardar.set('Completa los campos obligatorios antes de crear la lista.');
      return;
    }

    if (this.seleccionados().size === 0) {
      this.errorGuardar.set('Selecciona al menos un pasajero.');
      return;
    }

    this.guardando.set(true);
    try {
      const respuesta = await this.listas.crearLista({
        area_id: this.areaId(),
        grupo: this.grupo(),
        fecha_servicio: this.fecha(),
        turno: this.turno() as Turno,
        pasajero_ids: [...this.seleccionados()],
      });
      this.listaCreada.set(respuesta.lista);
      this.seleccionados.set(new Set());
      this.intentoEnviar.set(false);
    } catch (error) {
      this.errorGuardar.set(ListasTransporte.mensajeError(error, 'No se pudo crear la lista.'));
    } finally {
      this.guardando.set(false);
    }
  }

  nuevaLista() {
    this.listaCreada.set(null);
    this.fecha.set('');
    this.turno.set('');
    this.intentoEnviar.set(false);
  }

  private reiniciarPasajeros() {
    this.pasajeros.set([]);
    this.seleccionados.set(new Set());
    this.consultado.set(false);
    this.errorPasajeros.set('');
    this.listaCreada.set(null);
  }
}
