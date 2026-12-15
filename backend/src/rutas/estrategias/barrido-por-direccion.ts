import { Injectable } from '@nestjs/common';
import { EstrategiaRuta } from '../estrategia-ruta';
import { distanciaKm, rumbo, CAPACIDAD_MAXIMA, Coordenada, GrupoCalculado, PuntoRecojo, Sentido } from '../rutas.comun';

@Injectable()
export class BarridoPorDireccion implements EstrategiaRuta {
  readonly nombre = 'BARRIDO_POR_DIRECCION';
  readonly descripcion =
    'Agrupa a los pasajeros por la dirección en la que viven vistos desde el aeropuerto y, en cada grupo, ' +
    'recoge del más lejano al más cercano (ida) o deja del más cercano al más lejano (regreso).';

  calcular(puntos: PuntoRecojo[], sentido: Sentido, destino: Coordenada): GrupoCalculado[] {
    if (puntos.length === 0) return [];

    const conAngulo = puntos
      .map(p => ({ punto: p, angulo: rumbo(destino, p) }))
      .sort((a, b) => a.angulo - b.angulo);

    const inicio = this.indiceDespuesDelMayorHueco(conAngulo.map(c => c.angulo));
    const barrido = [...conAngulo.slice(inicio), ...conAngulo.slice(0, inicio)];

    const cortes = this.cortesEnHuecos(
      barrido.map(c => c.angulo),
      Math.ceil(barrido.length / CAPACIDAD_MAXIMA),
    );

    const grupos: GrupoCalculado[] = [];
    let desde = 0;
    for (const hasta of [...cortes, barrido.length]) {
      const sector = barrido.slice(desde, hasta).map(c => c.punto);
      for (const parte of this.dividirPorCapacidad(sector)) {
        grupos.push({ pasajeros: this.ordenar(parte, sentido, destino) });
      }
      desde = hasta;
    }
    return grupos;
  }

  private cortesEnHuecos(angulos: number[], cantidadSectores: number): number[] {
    const huecos = angulos
      .slice(1)
      .map((angulo, i) => ({ indice: i + 1, hueco: angulo - angulos[i] }))
      .sort((a, b) => b.hueco - a.hueco);

    return huecos
      .slice(0, Math.max(cantidadSectores - 1, 0))
      .map(h => h.indice)
      .sort((a, b) => a - b);
  }

  private dividirPorCapacidad(sector: PuntoRecojo[]): PuntoRecojo[][] {
    const partes = Math.ceil(sector.length / CAPACIDAD_MAXIMA);
    const base = Math.floor(sector.length / partes);
    const sobrantes = sector.length % partes;
    const resultado: PuntoRecojo[][] = [];
    let desde = 0;
    for (let i = 0; i < partes; i++) {
      const tamano = base + (i < sobrantes ? 1 : 0);
      resultado.push(sector.slice(desde, desde + tamano));
      desde += tamano;
    }
    return resultado;
  }

  private ordenar(pasajeros: PuntoRecojo[], sentido: Sentido, destino: Coordenada): PuntoRecojo[] {
    const lejania = (p: PuntoRecojo) => distanciaKm(p, destino);
    return [...pasajeros].sort((a, b) =>
      sentido === 'IDA' ? lejania(b) - lejania(a) : lejania(a) - lejania(b),
    );
  }

  private indiceDespuesDelMayorHueco(angulos: number[]): number {
    let mayorHueco = -1;
    let indice = 0;
    for (let i = 0; i < angulos.length; i++) {
      const siguiente = i === angulos.length - 1 ? angulos[0] + 360 : angulos[i + 1];
      const hueco = siguiente - angulos[i];
      if (hueco > mayorHueco) {
        mayorHueco = hueco;
        indice = (i + 1) % angulos.length;
      }
    }
    return indice;
  }
}
