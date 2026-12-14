import {Injectable,BadRequestException,NotFoundException,ConflictException,InternalServerErrorException,} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { UsersService, enlaceDesdeCoordenadas } from '../users/users.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { CreateListaDto, TURNOS, Turno } from './dto/create-lista.dto';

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

function hoyLaPaz(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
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
    const fecha = dto.fecha_servicio?.trim();
    const turno = dto.turno?.trim().toUpperCase() as Turno;
    const pasajeroIds = Array.isArray(dto.pasajero_ids)
      ? [...new Set(dto.pasajero_ids.filter(id => typeof id === 'string' && id.trim()))]
      : [];

    if (!areaId || !grupo || !fecha || !turno) {
      throw new BadRequestException(
        'El área, grupo, fecha del servicio y turno son obligatorios',
      );
    }

    if (!TURNOS.includes(turno)) {
      throw new BadRequestException('El turno debe ser Mañana, Tarde o Noche');
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(Date.parse(`${fecha}T00:00:00Z`))) {
      throw new BadRequestException('La fecha del servicio no es válida');
    }

    if (fecha < hoyLaPaz()) {
      throw new BadRequestException('La fecha del servicio no puede ser anterior a hoy');
    }

    if (pasajeroIds.length === 0) {
      throw new BadRequestException('Selecciona al menos un pasajero');
    }

    const { data: area, error: areaError } = await supabase
      .from('areas')
      .select('id, activa')
      .eq('id', areaId)
      .maybeSingle();

    if (areaError) {
      throw new InternalServerErrorException('No se pudo verificar el área');
    }

    if (!area || !area.activa) {
      throw new BadRequestException('El área seleccionada no existe o está inactiva');
    }

    const disponibles = await this.usersService.getPasajerosPorAreaYGrupo(areaId, grupo);
    const idsDisponibles = new Set((disponibles ?? []).map(p => p.pasajero_id));
    const invalidos = pasajeroIds.filter(id => !idsDisponibles.has(id));

    if (invalidos.length > 0) {
      throw new BadRequestException(
        'Algunos pasajeros seleccionados no pertenecen al área y grupo indicados',
      );
    }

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

    const { error: detalleError } = await supabase
      .from('lista_pasajeros')
      .insert(pasajeroIds.map(pasajero_id => ({ lista_id: lista.id, pasajero_id })));

    if (detalleError) {
      console.error('Error al registrar pasajeros de la lista:', detalleError.message);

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

    await this.avisarListaEnviada(listaPublicada);

    return {
      mensaje: 'Lista publicada correctamente',
      lista: listaPublicada,
    };
  }

  private async avisarListaEnviada(lista: {
    id: string;
    area_nombre: string;
    grupo: string;
    fecha_servicio: string;
    turno: Turno;
    pasajeros?: unknown[];
  }) {
    const turnos: Record<Turno, string> = { MANANA: 'Mañana', TARDE: 'Tarde', NOCHE: 'Noche' };
    const [anio, mes, dia] = lista.fecha_servicio.split('-');
    const cantidad = lista.pasajeros?.length ?? 0;

    try {
      await this.notificacionesService.crearParaRol('PLANIFICADOR', {
        tipo: 'LISTA_ENVIADA',
        titulo: `Nueva lista: ${lista.area_nombre} – Grupo ${lista.grupo}`,
        mensaje:
          `La aerolínea envió la lista del ${dia}/${mes}/${anio} (turno ${turnos[lista.turno]}) ` +
          `con ${cantidad} pasajero${cantidad === 1 ? '' : 's'}.`,
        enlace: `/planning-agapex?lista=${lista.id}`,
      });
    } catch (error) {
      console.error('No se pudo notificar la lista enviada:', error);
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
      creado_por_nombre: creador ? `${creador.nombres} ${creador.apellidos}`.trim() : '',
    };
  }
}
