import { Component, EventEmitter, OnInit, Output, computed, signal } from '@angular/core';
import {
  ESTADO_LABEL,
  EstadoLista,
  ListaResumen,
  ListasTransporte,
  TURNO_LABEL,
  formatearFecha,
} from '../../../core/services/listas-transporte';

type Periodo = 'semana' | 'mes' | 'todas';

function fechaIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-inicio-aerolinea',
  standalone: true,
  templateUrl: './inicio-aerolinea.html',
  styleUrl: './inicio-aerolinea.scss',
})
export class InicioAerolinea implements OnInit {
  @Output() irA = new EventEmitter<'crear-lista' | 'mis-listas' | 'listas-enviadas'>();
  @Output() verLista = new EventEmitter<string>();

  readonly turnoLabel = TURNO_LABEL;
  readonly estadoLabel = ESTADO_LABEL;
  readonly formatearFecha = formatearFecha;

  nombre = signal('');
  listas = signal<ListaResumen[]>([]);
  cargando = signal(true);
  error = signal('');
  periodo = signal<Periodo>('semana');

  listasPeriodo = computed(() => {
    const periodo = this.periodo();
    if (periodo === 'todas') return this.listas();

    const hoy = new Date();
    let desde: Date;
    let hasta: Date;
    if (periodo === 'semana') {
      const lunes = (hoy.getDay() + 6) % 7;
      desde = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - lunes);
      hasta = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + 6);
    } else {
      desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      hasta = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
    }
    const [d, h] = [fechaIso(desde), fechaIso(hasta)];
    return this.listas().filter(l => l.fecha_servicio >= d && l.fecha_servicio <= h);
  });

  borradores = computed(() => this.contar('BORRADOR'));
  enviadas = computed(() => this.contar('PUBLICADA'));

  ultimas = computed(() =>
    [...this.listas()].sort((a, b) => b.creado_en.localeCompare(a.creado_en)).slice(0, 5),
  );

  constructor(private readonly servicio: ListasTransporte) {}

  async ngOnInit() {
    this.servicio
      .getUsuarioActual()
      .then(u => this.nombre.set(`${u.nombres} ${u.apellidos}`.trim()))
      .catch(() => this.nombre.set(''));
    await this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.listas.set(await this.servicio.getListas());
    } catch (error) {
      this.error.set(ListasTransporte.mensajeError(error, 'No se pudieron cargar tus listas.'));
    } finally {
      this.cargando.set(false);
    }
  }

  onPeriodoChange(event: Event) {
    this.periodo.set((event.target as HTMLSelectElement).value as Periodo);
  }

  claseArea(nombre: string): string {
    const n = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    return ['rampa', 'carga', 'trafico', 'mantenimiento', 'administracion'].includes(n)
      ? `chip--${n}`
      : '';
  }

  private contar(estado: EstadoLista) {
    return this.listasPeriodo().filter(l => l.estado === estado).length;
  }
}
