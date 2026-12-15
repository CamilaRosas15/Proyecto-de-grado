import { Component, ElementRef, OnDestroy, afterNextRender, model, signal, viewChild } from '@angular/core';
import * as L from 'leaflet';
import { Punto } from '../../../core/services/cuentas';

const SANTA_CRUZ: L.LatLngTuple = [-17.7833, -63.1821];

@Component({
  selector: 'app-elegir-punto',
  standalone: true,
  template: `
    <p>Toca el mapa en el lugar donde te recogerán.</p>
    <div #mapa class="mapa" role="application" aria-label="Mapa para marcar el punto de recojo"></div>
    <button type="button" [disabled]="buscando()" (click)="usarUbicacionActual()">
      <span class="ag-icon" aria-hidden="true">my_location</span>
      {{ buscando() ? 'Buscando...' : 'Usar mi ubicación actual' }}
    </button>
    @if (aviso()) {
      <p class="aviso" role="status">{{ aviso() }}</p>
    }
  `,
  styles: `
    :host { display: block; }
    p { margin: 0 0 8px; color: var(--ag-text-muted); font-size: 13px; }
    .mapa { position: relative; z-index: 0; height: 300px; border: 1px solid #d5dbe6; border-radius: 10px; }
    .aviso { margin: 8px 0 0; color: #b42318; }
    button {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      margin-top: 10px;
      padding: 0 16px;
      border: 1px solid #d5dbe6;
      border-radius: 8px;
      background: #ffffff;
      color: #142044;
      font-weight: 600;
      cursor: pointer;
    }
    button:disabled { opacity: 0.6; cursor: wait; }
    :host ::ng-deep .punto-recojo { color: #c2283f; }
    :host ::ng-deep .punto-recojo .ag-icon { font-size: 40px; font-variation-settings: 'FILL' 1; }
  `,
})
export class ElegirPunto implements OnDestroy {
  readonly punto = model<Punto | null>(null);
  readonly buscando = signal(false);
  readonly aviso = signal('');

  private readonly contenedor = viewChild.required<ElementRef<HTMLDivElement>>('mapa');
  private mapa: L.Map | null = null;
  private marcador: L.Marker | null = null;

  constructor() {
    afterNextRender(() => this.crearMapa());
  }

  ngOnDestroy(): void {
    this.mapa?.remove();
    this.mapa = null;
  }

  usarUbicacionActual(): void {
    if (!navigator.geolocation) {
      this.aviso.set('Tu navegador no permite usar la ubicación. Marca el punto en el mapa.');
      return;
    }

    this.aviso.set('');
    this.buscando.set(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.buscando.set(false);
        this.marcar(coords.latitude, coords.longitude);
        this.mapa?.setView([coords.latitude, coords.longitude], 17);
      },
      () => {
        this.buscando.set(false);
        this.aviso.set('No se pudo obtener tu ubicación. Marca el punto en el mapa.');
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  private crearMapa(): void {
    const inicial = this.punto();
    this.mapa = L.map(this.contenedor().nativeElement).setView(
      inicial ? [inicial.latitud, inicial.longitud] : SANTA_CRUZ,
      inicial ? 16 : 12,
    );
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; colaboradores de OpenStreetMap',
    }).addTo(this.mapa);
    this.mapa.on('click', ({ latlng }) => this.marcar(latlng.lat, latlng.lng));

    if (inicial) this.dibujar(inicial);
  }

  private marcar(lat: number, lng: number): void {
    const { lat: latitud, lng: longitud } = L.latLng(lat, lng).wrap();
    const punto = { latitud: Number(latitud.toFixed(6)), longitud: Number(longitud.toFixed(6)) };
    this.aviso.set('');
    this.punto.set(punto);
    this.dibujar(punto);
  }

  private dibujar({ latitud, longitud }: Punto): void {
    if (!this.mapa) return;

    if (this.marcador) {
      this.marcador.setLatLng([latitud, longitud]);
      return;
    }

    this.marcador = L.marker([latitud, longitud], {
      interactive: false,
      icon: L.divIcon({
        className: 'punto-recojo',
        html: '<span class="ag-icon">location_on</span>',
        iconSize: [40, 40],
        iconAnchor: [20, 38],
      }),
    }).addTo(this.mapa);
  }
}
