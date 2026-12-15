import { AgButton } from '../../../shared/components/ag-button/ag-button';
import { Component, EventEmitter, Input, OnInit, Output, computed, signal } from '@angular/core';
import {Area,ListaDetalle,ListasTransporte,PasajeroDisponible,TURNO_LABEL,Turno,fechaIso,formatearFecha,} from '../../../core/services/listas-transporte';
import { Modal } from '../../../core/services/modal';

@Component({
  selector: 'app-crear-lista',
  standalone: true,
  imports: [AgButton],
  templateUrl: './crear-lista.html',
  styleUrl: './crear-lista.scss',
})
export class CrearLista implements OnInit {
  @Input() listaId: string | null = null;
  @Output() volver = new EventEmitter<void>();
  @Output() verLista = new EventEmitter<string>();

  readonly turnos: { valor: Turno; label: string }[] = (Object.keys(TURNO_LABEL) as Turno[]).map(
    valor => ({ valor, label: TURNO_LABEL[valor] }),
  );
  readonly fechaMinima = fechaIso();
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
  listaEditada = signal<ListaDetalle | null>(null);
  errorLista = signal('');

  areaNombre = computed(() => this.areas().find(a => a.id === this.areaId())?.nombre ?? '');
  cantidadSeleccionados = computed(() => this.seleccionados().size);
  todosSeleccionados = computed(
    () => this.pasajeros().length > 0 && this.seleccionados().size === this.pasajeros().length,
  );
  algunosSeleccionados = computed(
    () => this.seleccionados().size > 0 && !this.todosSeleccionados(),
  );
  fechaInvalida = computed(() => !!this.fecha() && this.fecha() < this.fechaMinima);

  constructor(
    private readonly listas: ListasTransporte,
    private readonly modal: Modal,
  ) {}

  ngOnInit() {
    return this.listaId ? this.cargarLista(this.listaId) : this.cargarAreas();
  }

  async cargarLista(id: string) {
    this.errorLista.set('');
    try {
      const lista = await this.listas.getLista(id);
      this.areas.set([{ id: lista.area_id ?? '', nombre: lista.area_nombre }]);
      this.areaId.set(lista.area_id ?? '');
      this.grupos.set([lista.grupo]);
      this.grupo.set(lista.grupo);
      this.fecha.set(lista.fecha_servicio);
      this.turno.set(lista.turno);
      this.listaEditada.set(lista);
      await this.consultarPersonal();
    } catch (error) {
      this.errorLista.set(ListasTransporte.mensajeError(error, 'No se pudo cargar la lista.'));
    }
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
      const disponibles = await this.listas.getPasajeros(areaId, grupo);
      if (this.areaId() !== areaId || this.grupo() !== grupo) return;
      const incluidos = this.pasajerosIncluidos();
      const pasajeros = [
        ...disponibles,
        ...incluidos.filter(i => !disponibles.some(d => d.pasajero_id === i.pasajero_id)),
      ];
      this.seleccionados.set(new Set(incluidos.map(i => i.pasajero_id)));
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

  private pasajerosIncluidos(): PasajeroDisponible[] {
    return (this.listaEditada()?.pasajeros ?? []).map(p => ({
      pasajero_id: p.pasajero_id,
      grupo: this.grupo(),
      pasajeros: { id: p.pasajero_id, usuarios: { nombres: p.nombres, apellidos: p.apellidos } },
    }));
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

  async guardarLista() {
    this.intentoEnviar.set(true);
    this.errorGuardar.set('');

    if (!this.areaId() || !this.grupo() || !this.fecha() || !this.turno() || this.fechaInvalida()) {
      this.errorGuardar.set('Completa los campos obligatorios antes de guardar la lista.');
      return;
    }

    if (this.seleccionados().size === 0) {
      this.errorGuardar.set('Selecciona al menos un pasajero.');
      return;
    }

    this.guardando.set(true);
    try {
      const servicio = {
        fecha_servicio: this.fecha(),
        turno: this.turno() as Turno,
        pasajero_ids: [...this.seleccionados()],
      };

      if (this.listaId) {
        const { mensaje } = await this.listas.editarLista(this.listaId, servicio);
        this.modal.exito(mensaje, 'Lista actualizada');
        this.verLista.emit(this.listaId);
        return;
      }

      const respuesta = await this.listas.crearLista({
        area_id: this.areaId(),
        grupo: this.grupo(),
        ...servicio,
      });
      this.listaCreada.set(respuesta.lista);
      this.seleccionados.set(new Set());
      this.intentoEnviar.set(false);
    } catch (error) {
      this.errorGuardar.set(ListasTransporte.mensajeError(error, 'No se pudo guardar la lista.'));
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
