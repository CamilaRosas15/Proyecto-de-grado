import { Injectable } from '@nestjs/common';
import { EstrategiaRuta } from '../estrategia-ruta';
import { distanciaKm, CAPACIDAD_MAXIMA, Coordenada, GrupoCalculado, PuntoRecojo, Sentido } from '../rutas.comun';

@Injectable()
export class VecinoMasCercano implements EstrategiaRuta {
  readonly nombre = 'VECINO_MAS_CERCANO';
  readonly descripcion =
    'Empieza por el pasajero más lejano del aeropuerto y va sumando siempre al más cercano ' +
    'del último recogido hasta llenar el vehículo.';

  calcular(puntos: PuntoRecojo[], sentido: Sentido, destino: Coordenada): GrupoCalculado[] {
    const pendientes = [...puntos];
    const grupos: GrupoCalculado[] = [];

    while (pendientes.length > 0) {
      pendientes.sort((a, b) => distanciaKm(b, destino) - distanciaKm(a, destino));
      let actual = pendientes.shift()!;
      const recorrido = [actual];

      while (recorrido.length < CAPACIDAD_MAXIMA && pendientes.length > 0) {
        const desde = actual;
        pendientes.sort((a, b) => distanciaKm(desde, a) - distanciaKm(desde, b));
        actual = pendientes.shift()!;
        recorrido.push(actual);
      }

      grupos.push({ pasajeros: sentido === 'IDA' ? recorrido : recorrido.reverse() });
    }
    return grupos;
  }
}
