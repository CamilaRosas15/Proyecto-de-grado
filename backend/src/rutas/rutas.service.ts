import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { ConsultaListas, ListasService } from '../listas/listas.service';
import { ESTRATEGIAS_RUTA, EstrategiaRuta } from './estrategia-ruta';
import { PASAJEROS_SIMULACION } from './simulacion';
import { AEROPUERTO_VIRU_VIRU, distanciaKm, redondear, vehiculoPara, GrupoRuta, PasajeroSinUbicacion, PuntoRecojo, ResultadoRuta, Sentido } from './rutas.comun';

@Injectable()
export class RutasService {
  constructor(
    @Inject(ESTRATEGIAS_RUTA) private readonly estrategias: EstrategiaRuta[],
    private readonly listasService: ListasService,
  ) {}

  listarEstrategias() {
    return this.estrategias.map(e => ({ nombre: e.nombre, descripcion: e.descripcion }));
  }

  async calcularParaLista(
    listaId: string,
    consulta: ConsultaListas,
    nombreEstrategia: string,
    sentido: Sentido,
  ): Promise<ResultadoRuta> {
    const lista = await this.listasService.obtener(listaId, consulta);

    const puntos: PuntoRecojo[] = [];
    const sinUbicacion: PasajeroSinUbicacion[] = [];

    for (const p of lista.pasajeros) {
      const nombre = `${p.nombres} ${p.apellidos}`.trim();
      if (p.latitud === null || p.longitud === null) {
        sinUbicacion.push({ pasajeroId: p.pasajero_id, nombre, direccion: p.direccion });
        continue;
      }
      puntos.push({
        pasajeroId: p.pasajero_id,
        nombre,
        direccion: p.direccion,
        enlaceMapa: p.enlace_mapa,
        latitud: p.latitud,
        longitud: p.longitud,
      });
    }

    return this.calcular(puntos, nombreEstrategia, sentido, sinUbicacion);
  }

  calcularSimulacion(nombreEstrategia: string, sentido: Sentido): ResultadoRuta {
    return this.calcular(PASAJEROS_SIMULACION, nombreEstrategia, sentido, []);
  }

  private calcular(
    puntos: PuntoRecojo[],
    nombreEstrategia: string,
    sentido: Sentido,
    sinUbicacion: PasajeroSinUbicacion[],
  ): ResultadoRuta {
    const estrategia = this.elegir(nombreEstrategia);
    const destino = AEROPUERTO_VIRU_VIRU;

    const grupos: GrupoRuta[] = estrategia
      .calcular(puntos, sentido, destino)
      .filter(g => g.pasajeros.length > 0)
      .map((grupo, i) => {
        const vehiculo = vehiculoPara(grupo.pasajeros.length);
        const recorrido =
          sentido === 'IDA' ? [...grupo.pasajeros, destino] : [destino, ...grupo.pasajeros];

        let distancia = 0;
        for (let j = 1; j < recorrido.length; j++) {
          distancia += distanciaKm(recorrido[j - 1], recorrido[j]);
        }

        return {
          numero: i + 1,
          vehiculo: vehiculo.tipo,
          capacidad: vehiculo.capacidad,
          distanciaKm: redondear(distancia),
          pasajeros: grupo.pasajeros.map((p, k) => ({
            ...p,
            orden: k + 1,
            distanciaAeropuertoKm: redondear(distanciaKm(p, destino)),
          })),
        };
      });

    return {
      estrategia: estrategia.nombre,
      sentido,
      destino,
      distanciaTotalKm: redondear(grupos.reduce((total, g) => total + g.distanciaKm, 0)),
      grupos,
      sinUbicacion,
    };
  }

  private elegir(nombre: string): EstrategiaRuta {
    const estrategia = this.estrategias.find(e => e.nombre === nombre);
    if (!estrategia) {
      throw new BadRequestException(
        `Estrategia no válida. Usa una de: ${this.estrategias.map(e => e.nombre).join(', ')}`,
      );
    }
    return estrategia;
  }
}
