import {Injectable,BadRequestException,ConflictException,InternalServerErrorException,NotFoundException,} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { UsersService, enlaceDesdeCoordenadas } from './users.service';
import { UpdateCuentaDto } from './dto/update-cuenta.dto';

export type EstadoCuenta = 'ACTIVO' | 'INACTIVO';

type Relacion<T> = T | T[] | null;

interface FilaUsuario {
  id: string;
  nombres: string;
  apellidos: string;
  email: string | null;
  estado: string;
  area_id: string | null;
  grupo: string | null;
  auth_user_id: string | null;
  roles: Relacion<{ nombre: string }>;
}

interface Ubicacion {
  direccion: string;
  enlace_mapa: string | null;
  referencia: string | null;
  latitud: number | null;
  longitud: number | null;
}

interface Asignacion {
  id: string;
  area_id: string;
  grupo: string | null;
  fecha_inicio: string;
}

function primero<T>(valor: Relacion<T>): T | null {
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

function fechaBolivia(diasAtras = 0): string {
  const fecha = new Date(Date.now() - diasAtras * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(fecha);
}

@Injectable()
export class CuentasService {
  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly usersService: UsersService,
  ) {}

  async listar() {
    const { data, error } = await this.supabaseService.client
      .from('usuarios')
      .select('id, nombres, apellidos, email, estado, roles (nombre)')
      .order('nombres')
      .order('apellidos');

    this.verificar(error, 'No se pudieron obtener las cuentas');

    return (data ?? []).map(({ roles, ...cuenta }) => ({
      ...cuenta,
      rol: primero(roles as Relacion<{ nombre: string }>)?.nombre ?? '',
    }));
  }

  async obtener(id: string) {
    const usuario = await this.buscarUsuario(id);
    const rol = primero(usuario.roles)?.nombre ?? '';

    const cuenta = {
      id: usuario.id,
      nombres: usuario.nombres,
      apellidos: usuario.apellidos,
      email: usuario.email ?? '',
      estado: usuario.estado,
      rol,
      area_id: usuario.area_id,
      grupo: usuario.grupo,
    };

    if (rol === 'CONDUCTOR') {
      return { ...cuenta, conductor: await this.buscarConductor(id) };
    }

    if (rol === 'PASAJERO') {
      const pasajero = await this.buscarPasajero(id);
      return {
        ...cuenta,
        area_id: pasajero.asignacion?.area_id ?? null,
        grupo: pasajero.asignacion?.grupo ?? null,
        pasajero: { telefono: pasajero.telefono, ...pasajero.ubicacion },
      };
    }

    return cuenta;
  }

  async actualizar(id: string, dto: UpdateCuentaDto) {
    const nombres = dto.nombres?.trim();
    const apellidos = dto.apellidos?.trim();
    const email = dto.email?.trim().toLowerCase();

    if (!nombres || !apellidos || !email) {
      throw new BadRequestException('Los nombres, apellidos y correo son obligatorios');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Correo inválido');
    }

    const usuario = await this.buscarUsuario(id);
    const rol = primero(usuario.roles)?.nombre;

    await this.verificarCorreoLibre(id, email);

    const datos: Record<string, string | null> = { nombres, apellidos, email };

    if (rol === 'RESPONSABLE_AEROLINEA') {
      const areaId = dto.area_id?.trim();
      const grupo = dto.grupo?.trim().toUpperCase();

      if (areaId !== usuario.area_id || grupo !== usuario.grupo) {
        await this.usersService.validarGrupoAerolinea(areaId, grupo);
      }

      datos.area_id = areaId ?? null;
      datos.grupo = grupo ?? null;
    }

    if (rol === 'CONDUCTOR') {
      await this.actualizarConductor(id, dto);
    }

    if (rol === 'PASAJERO') {
      await this.actualizarPasajero(id, dto);
    }

    await this.guardarUsuario(usuario, datos, email);

    return { mensaje: 'Los datos de la cuenta se actualizaron correctamente.' };
  }

  async cambiarEstado(id: string, estado: EstadoCuenta, administradoraId: string) {
    if (estado !== 'ACTIVO' && estado !== 'INACTIVO') {
      throw new BadRequestException('El estado debe ser ACTIVO o INACTIVO');
    }

    if (id === administradoraId) {
      throw new BadRequestException('No puedes cambiar el estado de tu propia cuenta');
    }

    const { data, error } = await this.supabaseService.client
      .from('usuarios')
      .update({ estado })
      .eq('id', id)
      .select('id')
      .maybeSingle();

    this.verificar(error, 'No se pudo cambiar el estado de la cuenta');

    if (!data) {
      throw new NotFoundException('La cuenta no existe');
    }

    return {
      mensaje: estado === 'ACTIVO' ? 'La cuenta fue reactivada.' : 'La cuenta fue desactivada.',
      estado,
    };
  }

  private async buscarUsuario(id: string): Promise<FilaUsuario> {
    const { data, error } = await this.supabaseService.client
      .from('usuarios')
      .select('id, nombres, apellidos, email, estado, area_id, grupo, auth_user_id, roles (nombre)')
      .eq('id', id)
      .maybeSingle();

    this.verificar(error, 'No se pudo obtener la cuenta');

    if (!data) {
      throw new NotFoundException('La cuenta no existe');
    }

    return data as FilaUsuario;
  }

  private async buscarConductor(usuarioId: string) {
    const { data, error } = await this.supabaseService.client
      .from('conductores')
      .select('telefono, tipo, licencia_numero, licencia_vence')
      .eq('usuario_id', usuarioId)
      .maybeSingle();

    this.verificar(error, 'No se pudieron obtener los datos del conductor');

    return data;
  }

  private async buscarPasajero(usuarioId: string) {
    const supabase = this.supabaseService.client;

    const { data, error } = await supabase
      .from('pasajeros')
      .select('id, telefono, ubicacion_id, ubicaciones (direccion, enlace_mapa, referencia, latitud, longitud)')
      .eq('usuario_id', usuarioId)
      .maybeSingle();

    this.verificar(error, 'No se pudieron obtener los datos del pasajero');

    if (!data) {
      throw new NotFoundException('La cuenta no tiene datos de pasajero');
    }

    const { data: asignaciones, error: asignacionError } = await supabase
      .from('asignaciones_area')
      .select('id, area_id, grupo, fecha_inicio')
      .eq('pasajero_id', data.id)
      .is('fecha_fin', null)
      .order('fecha_inicio', { ascending: false })
      .limit(1);

    this.verificar(asignacionError, 'No se pudo obtener el área del pasajero');

    return {
      id: data.id as string,
      telefono: data.telefono as string | null,
      ubicacion_id: data.ubicacion_id as string | null,
      ubicacion: primero(data.ubicaciones as Relacion<Ubicacion>),
      asignacion: (asignaciones?.[0] ?? null) as Asignacion | null,
    };
  }

  private async verificarCorreoLibre(id: string, email: string) {
    const { data, error } = await this.supabaseService.client
      .from('usuarios')
      .select('id')
      .eq('email', email)
      .neq('id', id)
      .limit(1);

    this.verificar(error, 'Error al verificar el correo');

    if (data?.length) {
      throw new ConflictException('El correo ya está registrado');
    }
  }

  private async guardarUsuario(
    usuario: FilaUsuario,
    datos: Record<string, string | null>,
    email: string,
  ) {
    const supabase = this.supabaseService.client;
    const authId = usuario.auth_user_id;
    const cambiaCorreo = !!authId && email !== usuario.email;

    if (cambiaCorreo) {
      const { error } = await supabase.auth.admin.updateUserById(authId, {
        email,
        email_confirm: true,
      });
      this.verificar(error, 'No se pudo cambiar el correo de acceso');
    }

    const { error } = await supabase.from('usuarios').update(datos).eq('id', usuario.id);

    if (error && cambiaCorreo && usuario.email) {
      const { error: reversion } = await supabase.auth.admin.updateUserById(authId, {
        email: usuario.email,
        email_confirm: true,
      });
      if (reversion) console.error('No se pudo revertir el correo de acceso:', reversion.message);
    }

    this.verificar(error, 'No se pudieron guardar los datos de la cuenta');
  }

  private async actualizarConductor(usuarioId: string, dto: UpdateCuentaDto) {
    const actual = await this.buscarConductor(usuarioId);

    if (!actual) {
      throw new NotFoundException('La cuenta no tiene datos de conductor');
    }

    const datos = this.usersService.validarDatosConductor(dto, actual.licencia_vence as string | null);

    const { error } = await this.supabaseService.client
      .from('conductores')
      .update(datos)
      .eq('usuario_id', usuarioId);

    this.verificar(error, 'No se pudieron guardar los datos del conductor');
  }

  private async actualizarPasajero(usuarioId: string, dto: UpdateCuentaDto) {
    const supabase = this.supabaseService.client;
    const direccion = dto.direccion?.trim();
    const areaId = dto.area_id?.trim();

    if (!direccion || !areaId) {
      throw new BadRequestException('La dirección y el área son obligatorias');
    }

    const coordenadas = this.usersService.validarCoordenadas(dto.latitud, dto.longitud);
    const pasajero = await this.buscarPasajero(usuarioId);
    const grupo = dto.grupo?.trim().toUpperCase() || null;
    const anterior = pasajero.asignacion;
    const cambiaArea = anterior?.area_id !== areaId;
    const area = cambiaArea ? await this.usersService.buscarAreaActiva(areaId) : null;

    const ubicacion = {
      direccion,
      referencia: dto.referencia?.trim() || null,
      latitud: coordenadas?.latitud ?? null,
      longitud: coordenadas?.longitud ?? null,
      enlace_mapa: this.resolverEnlace(dto.enlace_mapa, coordenadas, pasajero.ubicacion),
    };

    let ubicacionId = pasajero.ubicacion_id;

    if (ubicacionId) {
      const { error } = await supabase.from('ubicaciones').update(ubicacion).eq('id', ubicacionId);
      this.verificar(error, 'No se pudo guardar la ubicación');
    } else {
      const { data, error } = await supabase.from('ubicaciones').insert(ubicacion).select('id').single();
      this.verificar(error, 'No se pudo guardar la ubicación');
      ubicacionId = data!.id as string;
    }

    const { error } = await supabase
      .from('pasajeros')
      .update({ telefono: dto.telefono?.trim() || null, ubicacion_id: ubicacionId })
      .eq('id', pasajero.id);

    this.verificar(error, 'No se pudieron guardar los datos del pasajero');

    if (cambiaArea || anterior?.grupo !== grupo) {
      await this.cambiarAsignacion(pasajero.id, anterior, {
        area_id: areaId,
        grupo,
        ...(area ? { cargo: area.nombre } : {}),
      });
    }
  }

  private async cambiarAsignacion(
    pasajeroId: string,
    anterior: Asignacion | null,
    nueva: { area_id: string; grupo: string | null; cargo?: string },
  ) {
    const supabase = this.supabaseService.client;
    const hoy = fechaBolivia();

    if (anterior && anterior.fecha_inicio >= hoy) {
      const { error } = await supabase.from('asignaciones_area').update(nueva).eq('id', anterior.id);
      this.verificar(error, 'No se pudo guardar el área y el grupo');
      return;
    }

    let cargo = nueva.cargo ?? null;

    if (anterior) {
      const { data, error } = await supabase
        .from('asignaciones_area')
        .update({ fecha_fin: fechaBolivia(1) })
        .eq('id', anterior.id)
        .select('cargo')
        .single();
      this.verificar(error, 'No se pudo guardar el área y el grupo');
      cargo ??= data!.cargo as string | null;
    }

    const { error } = await supabase
      .from('asignaciones_area')
      .insert({ ...nueva, cargo, pasajero_id: pasajeroId, fecha_inicio: hoy, fecha_fin: null });

    if (error && anterior) {
      const { error: reversion } = await supabase
        .from('asignaciones_area')
        .update({ fecha_fin: null })
        .eq('id', anterior.id);
      if (reversion) console.error('No se pudo revertir la asignación:', reversion.message);
    }

    this.verificar(error, 'No se pudo guardar el área y el grupo');
  }

  private resolverEnlace(
    enlace: string | undefined,
    coordenadas: { latitud: number; longitud: number } | null,
    anterior: Ubicacion | null,
  ): string | null {
    const escrito = enlace?.trim() || null;
    const generado =
      anterior?.latitud != null && anterior.longitud != null
        ? enlaceDesdeCoordenadas(Number(anterior.latitud), Number(anterior.longitud))
        : null;

    if (escrito && escrito !== generado) return escrito;

    return coordenadas ? enlaceDesdeCoordenadas(coordenadas.latitud, coordenadas.longitud) : null;
  }

  private verificar(error: { message: string } | null, mensaje: string) {
    if (!error) return;
    console.error(`${mensaje}:`, error.message);
    throw new InternalServerErrorException(mensaje);
  }
}
