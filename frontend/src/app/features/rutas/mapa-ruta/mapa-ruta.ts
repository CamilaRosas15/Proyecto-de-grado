import {
  Component,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import * as L from 'leaflet';
import {
  EstrategiaRutaInfo,
  GrupoRuta,
  ResultadoRuta,
  Rutas,
  Sentido,
} from '../../../core/services/rutas';

const COLORES = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#4b5563'];

const NOMBRE_ESTRATEGIA: Record<string, string> = {
  BARRIDO_POR_DIRECCION: 'Barrido por dirección',
  VECINO_MAS_CERCANO: 'Vecino más cercano',
};

const NOMBRE_VEHICULO: Record<string, string> = {
  MOVIL: 'Móvil',
  VAGONETA: 'Vagoneta',
  BUS: 'Bus',
  COASTER: 'Coaster',
};

@Component({
  selector: 'app-mapa-ruta',
  standalone: true,
  templateUrl: './mapa-ruta.html',
  styleUrl: './mapa-ruta.scss',
})
export class MapaRuta implements OnInit, OnDestroy {
  private readonly rutas = inject(Rutas);

  @Input() listaId: string | null = null;

  @ViewChild('contenedorMapa', { static: true }) contenedorMapa!: ElementRef<HTMLDivElement>;

  readonly estrategias = signal<EstrategiaRutaInfo[]>([]);
  readonly estrategia = signal('BARRIDO_POR_DIRECCION');
  readonly sentido = signal<Sentido>('IDA');
  readonly resultado = signal<ResultadoRuta | null>(null);
  readonly cargando = signal(false);
  readonly error = signal('');

  readonly color = (i: number) => COLORES[i % COLORES.length];
  readonly nombreEstrategia = (n: string) => NOMBRE_ESTRATEGIA[n] ?? n;
  readonly nombreVehiculo = (v: string) => NOMBRE_VEHICULO[v] ?? v;

  private mapa: L.Map | null = null;
  private capa: L.LayerGroup | null = null;

  constructor() {
    afterNextRender(() => this.crearMapa());
  }

  async ngOnInit(): Promise<void> {
    try {
      this.estrategias.set(await this.rutas.estrategias());
    } catch {
      this.estrategias.set([]);
    }
    await this.calcular();
  }

  ngOnDestroy(): void {
    this.mapa?.remove();
    this.mapa = null;
  }

  descripcionActual(): string {
    return this.estrategias().find(e => e.nombre === this.estrategia())?.descripcion ?? '';
  }

  async cambiarEstrategia(nombre: string): Promise<void> {
    this.estrategia.set(nombre);
    await this.calcular();
  }

  async cambiarSentido(sentido: Sentido): Promise<void> {
    this.sentido.set(sentido);
    await this.calcular();
  }

  async calcular(): Promise<void> {
    this.cargando.set(true);
    this.error.set('');
    try {
      const resultado = await this.rutas.calcular(this.listaId, this.estrategia(), this.sentido());
      this.resultado.set(resultado);
      this.dibujar();
    } catch (error) {
      this.resultado.set(null);
      this.error.set(
        error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
          ? error.error.message
          : 'No se pudo calcular la ruta. Revisa que el servidor esté encendido.',
      );
    } finally {
      this.cargando.set(false);
    }
  }

  private crearMapa(): void {
    if (this.mapa) return;
    this.mapa = L.map(this.contenedorMapa.nativeElement, { zoomControl: true }).setView(
      [-17.75, -63.16],
      11,
    );
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; colaboradores de OpenStreetMap',
    }).addTo(this.mapa);
    this.capa = L.layerGroup().addTo(this.mapa);
    this.dibujar();
  }

  private dibujar(): void {
    const resultado = this.resultado();
    if (!this.mapa || !this.capa || !resultado) return;

    this.capa.clearLayers();
    const destino: L.LatLngTuple = [resultado.destino.latitud, resultado.destino.longitud];
    const limites = L.latLngBounds([destino, destino]);

    L.marker(destino, {
      icon: L.divIcon({
        className: 'mapa-ruta__aeropuerto',
        html: '<span class="ag-icon">flight</span>',
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      }),
    })
      .bindTooltip(resultado.destino.nombre)
      .addTo(this.capa);

    resultado.grupos.forEach((grupo, i) => this.dibujarGrupo(grupo, this.color(i), destino, limites));

    this.mapa.invalidateSize();
    this.mapa.fitBounds(limites, { padding: [30, 30] });
  }

  private dibujarGrupo(grupo: GrupoRuta, color: string, destino: L.LatLngTuple, limites: L.LatLngBounds): void {
    const puntos = grupo.pasajeros.map(p => [p.latitud, p.longitud] as L.LatLngTuple);
    const linea = this.sentido() === 'IDA' ? [...puntos, destino] : [destino, ...puntos];

    L.polyline(linea, { color, weight: 4, opacity: 0.8 }).addTo(this.capa!);

    grupo.pasajeros.forEach(p => {
      const punto: L.LatLngTuple = [p.latitud, p.longitud];
      limites.extend(punto);
      L.marker(punto, {
        icon: L.divIcon({
          className: 'mapa-ruta__marcador',
          html: `<span style="background:${color}">${p.orden}</span>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
      })
        .bindTooltip(`${grupo.numero}.${p.orden} · ${this.escapar(p.nombre)}<br>${this.escapar(p.direccion ?? '')}`)
        .addTo(this.capa!);
    });
  }

  private escapar(texto: string): string {
    const div = document.createElement('div');
    div.textContent = texto;
    return div.innerHTML;
  }
}
