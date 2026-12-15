import { Component, EventEmitter, Input, OnInit, Output, computed, signal } from '@angular/core';
import { AgButton } from '../../../shared/components/ag-button/ag-button';
import { MapaRuta } from '../../rutas/mapa-ruta/mapa-ruta';
import { Modal } from '../../../core/services/modal';
import {ESTADO_LABEL,EstadoLista,ListaDetalle,ListaResumen,ListasTransporte,TURNO_LABEL,fechaIso,formatearFecha,} from '../../../core/services/listas-transporte';

@Component({
  selector: 'app-listas-consulta',
  standalone: true,
  imports: [AgButton, MapaRuta],
  templateUrl: './listas-consulta.html',
  styleUrl: './listas-consulta.scss',
})
export class ListasConsulta implements OnInit {
  @Input() modo: 'aerolinea' | 'agapex' = 'aerolinea';
  @Input() listaInicialId: string | null = null;
  @Input() estadoInicial: EstadoLista | '' = '';
  @Output() volver = new EventEmitter<void>();
  @Output() crearLista = new EventEmitter<void>();
  @Output() editarLista = new EventEmitter<string>();

  readonly turnoLabel = TURNO_LABEL;
  readonly formatearFecha = formatearFecha;

  listas = signal<ListaResumen[]>([]);
  cargando = signal(false);
  error = signal('');
  filtroFecha = signal('');
  filtroEstado = signal<EstadoLista | ''>('');

  enDetalle = signal(false);
  verRuta = signal(false);
  detalle = signal<ListaDetalle | null>(null);
  cargandoDetalle = signal(false);
  errorDetalle = signal('');
  publicando = signal(false);
  revisando = signal(false);
  enviandoId = signal<string | null>(null);
  avisoTabla = signal<{ tipo: 'exito' | 'error'; texto: string } | null>(null);
  mensajeDetalle = signal('');

  listasFiltradas = computed(() => {
    const estado = this.filtroEstado();
    return estado ? this.listas().filter(l => l.estado === estado) : this.listas();
  });

  constructor(
    private readonly servicio: ListasTransporte,
    private readonly modal: Modal,
  ) {}

  async ngOnInit() {
    this.filtroEstado.set(this.estadoInicial);
    if (this.listaInicialId) {
      this.verDetalle(this.listaInicialId);
    }
    await this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.listas.set(await this.servicio.getListas(this.filtroFecha() || undefined));
    } catch (error) {
      this.error.set(ListasTransporte.mensajeError(error, 'No se pudieron cargar las listas.'));
    } finally {
      this.cargando.set(false);
    }
  }

  onFechaChange(event: Event) {
    this.filtroFecha.set((event.target as HTMLInputElement).value);
    this.cargar();
  }

  onEstadoChange(event: Event) {
    this.filtroEstado.set((event.target as HTMLSelectElement).value as EstadoLista | '');
  }

  limpiarFiltros() {
    const recargar = !!this.filtroFecha();
    this.filtroFecha.set('');
    this.filtroEstado.set('');
    if (recargar) this.cargar();
  }

  async verDetalle(id: string) {
    this.enDetalle.set(true);
    this.verRuta.set(false);
    this.detalle.set(null);
    this.errorDetalle.set('');
    this.mensajeDetalle.set('');
    this.cargandoDetalle.set(true);
    try {
      this.detalle.set(await this.servicio.getLista(id));
    } catch (error) {
      this.errorDetalle.set(ListasTransporte.mensajeError(error, 'No se pudo cargar la lista.'));
    } finally {
      this.cargandoDetalle.set(false);
    }
  }

  cerrarDetalle() {
    this.enDetalle.set(false);
    this.detalle.set(null);
    this.errorDetalle.set('');
    this.cargandoDetalle.set(false);
    this.listaInicialId = null;
  }

  async enviarDesdeTabla(lista: ListaResumen) {
    const confirmado = await this.modal.confirmar(
      `Lista de ${lista.area_nombre} – Grupo ${lista.grupo} ` +
        `(${formatearFecha(lista.fecha_servicio)}, ${TURNO_LABEL[lista.turno]}).\n` +
        'Una vez enviada, la Planificadora AGAPEX podrá verla.',
      '¿Enviar a planificación?',
      'Enviar',
    );
    if (!confirmado) return;

    this.enviandoId.set(lista.id);
    this.avisoTabla.set(null);
    try {
      const respuesta = await this.servicio.publicarLista(lista.id);
      this.listas.update(ls =>
        ls.map(l => (l.id === lista.id ? { ...l, estado: 'PUBLICADA', publicado_en: respuesta.lista.publicado_en } : l)),
      );
      this.avisoTabla.set({ tipo: 'exito', texto: 'La lista fue enviada a planificación.' });
    } catch (error) {
      this.avisoTabla.set({
        tipo: 'error',
        texto: ListasTransporte.mensajeError(error, 'No se pudo enviar la lista.'),
      });
    } finally {
      this.enviandoId.set(null);
    }
  }

  async publicar() {
    const lista = this.detalle();
    if (!lista || lista.estado !== 'BORRADOR') return;

    this.publicando.set(true);
    this.errorDetalle.set('');
    try {
      const respuesta = await this.servicio.publicarLista(lista.id);
      this.detalle.set(respuesta.lista);
      this.mensajeDetalle.set('La lista fue enviada a planificación y ya es visible para la Planificadora AGAPEX.');
      this.listas.update(ls =>
        ls.map(l => (l.id === lista.id ? { ...l, estado: 'PUBLICADA', publicado_en: respuesta.lista.publicado_en } : l)),
      );
    } catch (error) {
      this.errorDetalle.set(ListasTransporte.mensajeError(error, 'No se pudo enviar la lista.'));
    } finally {
      this.publicando.set(false);
    }
  }

  etiquetaEstado(lista: ListaResumen): string {
    if (!lista.cambios) return ESTADO_LABEL[lista.estado];
    return this.modo === 'agapex' ? 'Actualizada · Revisar' : 'Actualizada';
  }

  puedeEditar(lista: ListaResumen): boolean {
    return this.modo === 'aerolinea' && lista.fecha_servicio >= fechaIso();
  }

  async marcarRevisada() {
    const lista = this.detalle();
    if (!lista?.cambios) return;

    this.revisando.set(true);
    this.errorDetalle.set('');
    try {
      await this.servicio.marcarRevisada(lista.id, lista.cambios);
      this.detalle.set({ ...lista, cambios: null });
      this.listas.update(ls => ls.map(l => (l.id === lista.id ? { ...l, cambios: null } : l)));
      this.mensajeDetalle.set('Marcaste los cambios como revisados.');
    } catch (error) {
      this.errorDetalle.set(ListasTransporte.mensajeError(error, 'No se pudo marcar la lista como revisada.'));
    } finally {
      this.revisando.set(false);
    }
  }

  formatearFechaHora(valor: string | null): string {
    if (!valor) return '—';
    return new Date(valor).toLocaleString('es-BO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
