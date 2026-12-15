import {Injectable,BadRequestException,NotFoundException,ConflictException,InternalServerErrorException,} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { UsersService, enlaceDesdeCoordenadas, fechaBolivia } from '../users/users.service';
import { NotificacionesService, type TipoNotificacion } from '../notificaciones/notificaciones.service';
import { CreateListaDto, TURNOS, Turno, UpdateListaDto } from './dto/create-lista.dto';

export interface ConsultaListas {
  usuarioId: string;
  rol: 'RESPONSABLE_AEROLINEA' | 'PLANIFICADOR';
}

const SELECT_RESUMEN = `
  id,
  grupo,
  fecha_servicio,
  turno,
  estado,
  creado_en,
  publicado_en,
  cambios,
  creado_por,
  areas ( id, nombre ),
  creador:usuarios ( nombres, apellidos ),
  lista_pasajeros ( count )
`;

const SELECT_DETALLE = `
  id,
  grupo,
  fecha_servicio,
  turno,
  estado,
  creado_en,
  publicado_en,
  cambios,
  creado_por,
  areas ( id, nombre ),
  creador:usuarios ( nombres, apellidos ),
  lista_pasajeros (
    pasajero_id,
    pasajeros (
      id,
      telefono,
      usuarios ( nombres, apellidos ),
      ubicaciones ( direccion, referencia, enlace_mapa, latitud, longitud )
    )
  )
`;

function uno<T>(valor: T | T[] | null | undefined): T | null {
  if (Array.isArray(valor)) return valor[0] ?? null;
  return valor ?? null;
}

const NOMBRE_TURNO: Record<Turno, string> = { MANANA: 'Mañana', TARDE: 'Tarde', NOCHE: 'Noche' };

function fechaLegible(fecha: string): string {
  return fecha.split('-').reverse().join('/');
}

function contarPasajeros(cantidad: number): string {
  return `${cantidad} pasajero${cantidad === 1 ? '' : 's'}`;
}

@Injectable()
export class ListasService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly usersService: UsersService,
    private readonly notificacionesService: NotificacionesService,
  ) {}

  async crear(dto: CreateListaDto, creadoPor: string) {
    const supabase = this.supabaseService.client;

    const areaId = dto.area_id?.trim();
    const grupo = dto.grupo?.trim().toUpperCase();

    if (!areaId || !grupo) {
      throw new BadRequestException('El área y el grupo son obligatorios');
    }

    const { fecha, turno, pasajeroIds } = this.leerServicio(dto);
    await this.usersService.buscarAreaActiva(areaId);
    await this.verificarPasajeros(areaId, grupo, pasajeroIds);

    const { data: lista, error: listaError } = await supabase
      .from('listas_transporte')
      .insert({
        area_id: areaId,
        grupo,
        fecha_servicio: fecha,
        turno,
        estado: 'BORRADOR',
        creado_por: creadoPor,
      })
      .select('id')
      .single();

    if (listaError || !lista) {
      console.error('Error al crear lista:', listaError?.message);
      throw new InternalServerErrorException('No se pudo crear la lista');
    }

    if (!(await this.agregarPasajeros(lista.id, pasajeroIds))) {
      const { error: e } = await supabase
        .from('listas_transporte')
        .delete()
        .eq('id', lista.id);

      if (e) console.error('Error al revertir la lista:', e.message);

      throw new InternalServerErrorException('No se pudo crear la lista');
    }

    return {
      mensaje: 'Lista creada correctamente',
      lista: await this.obtener(lista.id, {
        usuarioId: creadoPor,
        rol: 'RESPONSABLE_AEROLINEA',
      }),
    };
  }

  async actualizar(id: string, dto: UpdateListaDto, usuarioId: string) {
    const consulta: ConsultaListas = { usuarioId, rol: 'RESPONSABLE_AEROLINEA' };
    const lista = await this.obtener(id, consulta);

    if (lista.fecha_servicio < fechaBolivia()) {
      throw new ConflictException('La lista es de una fecha pasada y ya no se puede editar');
    }

    const { fecha, turno, pasajeroIds } = this.leerServicio(dto);
    const actuales = new Map<string, string>(
      lista.pasajeros.map((p: any) => [p.pasajero_id, `${p.nombres} ${p.apellidos}`.trim()]),
    );
    const agregados = pasajeroIds.filter(p => !actuales.has(p));
    const quitados = [...actuales.keys()].filter(p => !pasajeroIds.includes(p));

    const nombres = await this.verificarPasajeros(lista.area_id, lista.grupo, agregados);

    const cambios = [
      quitados.length && `Se quitó a: ${quitados.map(p => actuales.get(p)).join(', ')}.`,
      agregados.length && `Se agregó a: ${agregados.map(p => nombres.get(p)).join(', ')}.`,
      fecha !== lista.fecha_servicio &&
        `La fecha cambió de ${fechaLegible(lista.fecha_servicio)} a ${fechaLegible(fecha)}.`,
      turno !== lista.turno &&
        `El turno cambió de ${NOMBRE_TURNO[lista.turno]} a ${NOMBRE_TURNO[turno]}.`,
    ].filter(Boolean);

    if (cambios.length === 0) {
      throw new BadRequestException('No hiciste ningún cambio en la lista');
    }

    const enviada = lista.estado === 'PUBLICADA';

    const guardado =
      (await this.agregarPasajeros(id, agregados)) &&
      (await this.quitarPasajeros(id, quitados)) &&
      (await this.guardarDatos(id, {
        fecha_servicio: fecha,
        turno,
        ...(enviada ? { cambios: [lista.cambios, ...cambios].filter(Boolean).join('\n') } : {}),
      }));

    if (!guardado) {
      await this.quitarPasajeros(id, agregados);
      await this.agregarPasajeros(id, quitados);
      throw new InternalServerErrorException('No se pudieron guardar los cambios de la lista');
    }

    const actualizada = await this.obtener(id, consulta);

    if (enviada) {
      await this.avisarPlanificadora(
        actualizada,
        'GENERAL',
        'Lista actualizada',
        `${cambios.join(' ')} Ahora tiene ${contarPasajeros(pasajeroIds.length)}. Revisa la programación.`,
      );
    }

    return {
      mensaje: enviada
        ? 'La lista se actualizó y se avisó a la Planificadora AGAPEX.'
        : 'La lista se actualizó correctamente.',
      lista: actualizada,
    };
  }

  async marcarRevisada(id: string, cambiosVistos: string, consulta: ConsultaListas) {
    const lista = await this.obtener(id, consulta);

    if (lista.cambios && lista.cambios !== cambiosVistos) {
      throw new ConflictException('La lista volvió a cambiar. Ábrela de nuevo para ver los últimos cambios');
    }

    if (!(await this.guardarDatos(id, { cambios: null }))) {
      throw new InternalServerErrorException('No se pudo marcar la lista como revisada');
    }

    return { mensaje: 'Lista marcada como revisada', lista: { ...lista, cambios: null } };
  }

  async listar(consulta: ConsultaListas, fecha?: string) {
    let query = this.supabaseService.client
      .from('listas_transporte')
      .select(SELECT_RESUMEN)
      .order('fecha_servicio', { ascending: false })
      .order('creado_en', { ascending: false });

    query = this.aplicarVisibilidad(query, consulta);

    if (fecha) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        throw new BadRequestException('La fecha no es válida');
      }
      query = query.eq('fecha_servicio', fecha);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error al consultar listas:', error.message);
      throw new InternalServerErrorException('No se pudieron obtener las listas');
    }

    return (data ?? []).map((l: any) => ({
      ...this.mapearBase(l),
      cantidad_pasajeros: uno<{ count: number }>(l.lista_pasajeros)?.count ?? 0,
    }));
  }

  async obtener(id: string, consulta: ConsultaListas) {
    let query = this.supabaseService.client
      .from('listas_transporte')
      .select(SELECT_DETALLE)
      .eq('id', id);

    query = this.aplicarVisibilidad(query, consulta);

    const { data, error } = await query.maybeSingle();

    if (error) {
      console.error('Error al consultar lista:', error.message);
      throw new InternalServerErrorException('No se pudo obtener la lista');
    }

    if (!data) {
      throw new NotFoundException('La lista no existe o no tienes acceso a ella');
    }

    const l: any = data;

    const pasajeros = (l.lista_pasajeros ?? [])
      .map((lp: any) => {
        const p = uno<any>(lp.pasajeros);
        const u = uno<any>(p?.usuarios);
        const ub = uno<any>(p?.ubicaciones);
        const latitud = ub?.latitud != null ? Number(ub.latitud) : null;
        const longitud = ub?.longitud != null ? Number(ub.longitud) : null;
        return {
          pasajero_id: lp.pasajero_id,
          nombres: u?.nombres ?? '',
          apellidos: u?.apellidos ?? '',
          telefono: p?.telefono ?? null,
          direccion: ub?.direccion ?? null,
          referencia: ub?.referencia ?? null,
          enlace_mapa:
            ub?.enlace_mapa ??
            (latitud !== null && longitud !== null ? enlaceDesdeCoordenadas(latitud, longitud) : null),
          latitud,
          longitud,
        };
      })
      .sort((a: any, b: any) =>
        `${a.nombres} ${a.apellidos}`.localeCompare(`${b.nombres} ${b.apellidos}`, 'es'),
      );

    return {
      ...this.mapearBase(l),
      cantidad_pasajeros: pasajeros.length,
      pasajeros,
    };
  }

  async publicar(id: string, usuarioId: string) {
    const supabase = this.supabaseService.client;

    const { data: lista, error } = await supabase
      .from('listas_transporte')
      .select('id, estado')
      .eq('id', id)
      .eq('creado_por', usuarioId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException('No se pudo verificar la lista');
    }

    if (!lista) {
      throw new NotFoundException('La lista no existe o no tienes acceso a ella');
    }

    if (lista.estado !== 'BORRADOR') {
      throw new ConflictException('La lista ya fue publicada');
    }

    const { error: updateError } = await supabase
      .from('listas_transporte')
      .update({ estado: 'PUBLICADA', publicado_en: new Date().toISOString() })
      .eq('id', id)
      .eq('estado', 'BORRADOR');

    if (updateError) {
      console.error('Error al publicar lista:', updateError.message);
      throw new InternalServerErrorException('No se pudo publicar la lista');
    }

    const listaPublicada = await this.obtener(id, { usuarioId, rol: 'RESPONSABLE_AEROLINEA' });

    await this.avisarPlanificadora(
      listaPublicada,
      'LISTA_ENVIADA',
      'Nueva lista',
      `La aerolínea envió la lista del ${fechaLegible(listaPublicada.fecha_servicio)} ` +
        `(turno ${NOMBRE_TURNO[listaPublicada.turno]}) con ${contarPasajeros(listaPublicada.cantidad_pasajeros)}.`,
    );

    return {
      mensaje: 'Lista publicada correctamente',
      lista: listaPublicada,
    };
  }

  private leerServicio(dto: UpdateListaDto) {
    const fecha = dto.fecha_servicio?.trim();
    const turno = dto.turno?.trim().toUpperCase() as Turno;
    const pasajeroIds = Array.isArray(dto.pasajero_ids)
      ? [...new Set(dto.pasajero_ids.filter(id => typeof id === 'string' && id.trim()))]
      : [];

    if (!fecha || !turno) {
      throw new BadRequestException('La fecha del servicio y el turno son obligatorios');
    }

    if (!TURNOS.includes(turno)) {
      throw new BadRequestException('El turno debe ser Mañana, Tarde o Noche');
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(Date.parse(`${fecha}T00:00:00Z`))) {
      throw new BadRequestException('La fecha del servicio no es válida');
    }

    if (fecha < fechaBolivia()) {
      throw new BadRequestException('La fecha del servicio no puede ser anterior a hoy');
    }

    if (pasajeroIds.length === 0) {
      throw new BadRequestException('Selecciona al menos un pasajero');
    }

    return { fecha, turno, pasajeroIds };
  }

  private async verificarPasajeros(areaId: string, grupo: string, pasajeroIds: string[]) {
    const disponibles = await this.usersService.getPasajerosPorAreaYGrupo(areaId, grupo);
    const nombres = new Map<string, string>(
      (disponibles ?? []).map((p: any) => {
        const usuario = uno<any>(uno<any>(p.pasajeros)?.usuarios);
        return [p.pasajero_id, `${usuario?.nombres ?? ''} ${usuario?.apellidos ?? ''}`.trim()];
      }),
    );

    if (pasajeroIds.some(id => !nombres.has(id))) {
      throw new BadRequestException(
        'Algunos pasajeros seleccionados no pertenecen al área y grupo indicados',
      );
    }

    return nombres;
  }

  private async agregarPasajeros(listaId: string, pasajeroIds: string[]): Promise<boolean> {
    if (pasajeroIds.length === 0) return true;

    const { error } = await this.supabaseService.client
      .from('lista_pasajeros')
      .insert(pasajeroIds.map(pasajero_id => ({ lista_id: listaId, pasajero_id })));

    if (error) console.error('Error al agregar pasajeros a la lista:', error.message);
    return !error;
  }

  private async quitarPasajeros(listaId: string, pasajeroIds: string[]): Promise<boolean> {
    if (pasajeroIds.length === 0) return true;

    const { error } = await this.supabaseService.client
      .from('lista_pasajeros')
      .delete()
      .eq('lista_id', listaId)
      .in('pasajero_id', pasajeroIds);

    if (error) console.error('Error al quitar pasajeros de la lista:', error.message);
    return !error;
  }

  private async guardarDatos(
    id: string,
    datos: { fecha_servicio?: string; turno?: Turno; cambios?: string | null },
  ): Promise<boolean> {
    const { error } = await this.supabaseService.client
      .from('listas_transporte')
      .update(datos)
      .eq('id', id);

    if (error) console.error('Error al actualizar la lista:', error.message);
    return !error;
  }

  private async avisarPlanificadora(
    lista: { id: string; area_nombre: string; grupo: string },
    tipo: TipoNotificacion,
    asunto: string,
    mensaje: string,
  ) {
    try {
      await this.notificacionesService.crearParaRol('PLANIFICADOR', {
        tipo,
        titulo: `${asunto}: ${lista.area_nombre} – Grupo ${lista.grupo}`,
        mensaje,
        enlace: `/planning-agapex?lista=${lista.id}`,
      });
    } catch (error) {
      console.error('No se pudo notificar a la planificadora:', error);
    }
  }

  private aplicarVisibilidad<Q extends { eq: (c: string, v: string) => Q }>(
    query: Q,
    consulta: ConsultaListas,
  ): Q {
    return consulta.rol === 'RESPONSABLE_AEROLINEA'
      ? query.eq('creado_por', consulta.usuarioId)
      : query.eq('estado', 'PUBLICADA');
  }

  private mapearBase(l: any) {
    const area = uno<any>(l.areas);
    const creador = uno<any>(l.creador);
    return {
      id: l.id,
      area_id: area?.id ?? null,
      area_nombre: area?.nombre ?? '',
      grupo: l.grupo,
      fecha_servicio: l.fecha_servicio,
      turno: l.turno as Turno,
      estado: l.estado as 'BORRADOR' | 'PUBLICADA',
      creado_en: l.creado_en,
      publicado_en: l.publicado_en,
      cambios: (l.cambios ?? null) as string | null,
      creado_por_nombre: creador ? `${creador.nombres} ${creador.apellidos}`.trim() : '',
    };
  }
}
