export type Sentido = 'IDA' | 'REGRESO';

export interface Coordenada {
  latitud: number;
  longitud: number;
}

export interface PuntoRecojo extends Coordenada {
  pasajeroId: string;
  nombre: string;
  direccion: string | null;
  enlaceMapa: string | null;
}

export interface GrupoCalculado {
  pasajeros: PuntoRecojo[];
}

export interface GrupoRuta {
  numero: number;
  vehiculo: string;
  capacidad: number;
  distanciaKm: number;
  pasajeros: (PuntoRecojo & { orden: number; distanciaAeropuertoKm: number })[];
}

export interface PasajeroSinUbicacion {
  pasajeroId: string;
  nombre: string;
  direccion: string | null;
}

export interface ResultadoRuta {
  estrategia: string;
  sentido: Sentido;
  destino: Coordenada & { nombre: string };
  distanciaTotalKm: number;
  grupos: GrupoRuta[];
  sinUbicacion: PasajeroSinUbicacion[];
}

export const AEROPUERTO_VIRU_VIRU = {
  nombre: 'Aeropuerto Internacional Viru Viru',
  latitud: -17.644822,
  longitud: -63.135364,
};

const RADIO_TIERRA_KM = 6371;
const radianes = (grados: number) => (grados * Math.PI) / 180;

export function distanciaKm(a: Coordenada, b: Coordenada): number {
  const dLat = radianes(b.latitud - a.latitud);
  const dLng = radianes(b.longitud - a.longitud);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radianes(a.latitud)) * Math.cos(radianes(b.latitud)) * Math.sin(dLng / 2) ** 2;
  return 2 * RADIO_TIERRA_KM * Math.asin(Math.sqrt(h));
}

export function rumbo(desde: Coordenada, hacia: Coordenada): number {
  const lat1 = radianes(desde.latitud);
  const lat2 = radianes(hacia.latitud);
  const dLng = radianes(hacia.longitud - desde.longitud);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function redondear(valor: number, decimales = 2): number {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
}

export const CAPACIDAD_VEHICULO: { tipo: string; capacidad: number }[] = [
  { tipo: 'MOVIL', capacidad: 4 },
  { tipo: 'VAGONETA', capacidad: 6 },
  { tipo: 'BUS', capacidad: 8 },
];

export const CAPACIDAD_MAXIMA = Math.max(...CAPACIDAD_VEHICULO.map(v => v.capacidad));

export function vehiculoPara(cantidad: number): { tipo: string; capacidad: number } {
  return (
    CAPACIDAD_VEHICULO.find(v => v.capacidad >= cantidad) ??
    CAPACIDAD_VEHICULO[CAPACIDAD_VEHICULO.length - 1]
  );
}
