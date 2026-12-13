import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

export type TipoNotificacion =
  | 'LISTA_ENVIADA'
  | 'SERVICIO_ASIGNADO'
  | 'SERVICIO_MODIFICADO'
  | 'SERVICIO_CANCELADO'
  | 'GENERAL';

export interface NuevaNotificacion {
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
  enlace?: string | null;
}

const COLUMNAS = 'id, tipo, titulo, mensaje, enlace, leida, creada_en, leida_en';

@Injectable()
export class NotificacionesService {
  constructor(private readonly supabaseService: SupabaseService) {}

  /** Crea la misma notificación para varios usuarios. Devuelve cuántas creó. */
  async crearParaUsuarios(usuarioIds: string[], datos: NuevaNotificacion): Promise<number> {
    if (usuarioIds.length === 0) return 0;

    const filas = usuarioIds.map(usuario_id => ({
      usuario_id,
      tipo: datos.tipo,
      titulo: datos.titulo,
      mensaje: datos.mensaje,
      enlace: datos.enlace ?? null,
    }));

    const { error } = await this.supabaseService.client.from('notificaciones').insert(filas);

    if (error) {
      throw new InternalServerErrorException('No se pudieron crear las notificaciones: ' + error.message);
    }

    return filas.length;
  }

  /** Crea la notificación para todos los usuarios activos de un rol. */
  async crearParaRol(rol: string, datos: NuevaNotificacion): Promise<number> {
    const { data, error } = await this.supabaseService.client
      .from('usuarios')
      .select('id, roles!inner(nombre)')
      .eq('roles.nombre', rol)
      .eq('estado', 'ACTIVO');

    if (error) {
      throw new InternalServerErrorException('No se pudieron obtener los destinatarios: ' + error.message);
    }

    return this.crearParaUsuarios((data ?? []).map(u => u.id), datos);
  }

  async listar(usuarioId: string, limite = 30) {
    const { data, error } = await this.supabaseService.client
      .from('notificaciones')
      .select(COLUMNAS)
      .eq('usuario_id', usuarioId)
      .order('creada_en', { ascending: false })
      .limit(limite);

    if (error) {
      throw new InternalServerErrorException('No se pudieron obtener las notificaciones');
    }

    return data ?? [];
  }

  async contarNoLeidas(usuarioId: string) {
    const { count, error } = await this.supabaseService.client
      .from('notificaciones')
      .select('id', { count: 'exact', head: true })
      .eq('usuario_id', usuarioId)
      .eq('leida', false);

    if (error) {
      throw new InternalServerErrorException('No se pudo contar las notificaciones');
    }

    return { total: count ?? 0 };
  }

  async marcarLeida(id: string, usuarioId: string) {
    const { data, error } = await this.supabaseService.client
      .from('notificaciones')
      .update({ leida: true, leida_en: new Date().toISOString() })
      .eq('id', id)
      .eq('usuario_id', usuarioId)
      .select(COLUMNAS)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException('No se pudo actualizar la notificación');
    }

    if (!data) {
      throw new NotFoundException('La notificación no existe');
    }

    return data;
  }

  async marcarTodasLeidas(usuarioId: string) {
    const { error } = await this.supabaseService.client
      .from('notificaciones')
      .update({ leida: true, leida_en: new Date().toISOString() })
      .eq('usuario_id', usuarioId)
      .eq('leida', false);

    if (error) {
      throw new InternalServerErrorException('No se pudieron actualizar las notificaciones');
    }

    return { mensaje: 'Notificaciones marcadas como leídas' };
  }
}
