import { Coordenada, GrupoCalculado, PuntoRecojo, Sentido } from './rutas.comun';

export const ESTRATEGIAS_RUTA = Symbol('ESTRATEGIAS_RUTA');

export interface EstrategiaRuta {
  readonly nombre: string;
  readonly descripcion: string;
  calcular(puntos: PuntoRecojo[], sentido: Sentido, destino: Coordenada): GrupoCalculado[];
}
