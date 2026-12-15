import {Injectable,BadRequestException,ConflictException,InternalServerErrorException,} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateUserDto } from './dto/create-user.dto';
import { CreatePassengerDto } from './dto/create-passenger.dto';
import { CreateConductorDto, TIPOS_VEHICULO } from './dto/create-conductor.dto';

const MINIMO_PASSWORD = 8;

const URL_ACTIVAR_CUENTA = 'http://localhost:4200/activar-cuenta';

export function enlaceDesdeCoordenadas(latitud: number, longitud: number): string {
  return `https://www.google.com/maps?q=${latitud},${longitud}`;
}

const GRUPOS_POR_AREA: Record<string, string[]> = {
  'Tráfico': ['A', 'B', 'C'],
  'Mantenimiento': ['A', 'B', 'C', 'D'],
  'Administración': ['A'],
  'Carga': ['A'],
  'Rampa': ['A'],
};

@Injectable()
export class UsersService {
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  async createUser(dto: CreateUserDto, opciones = { enviarBienvenida: true }) {
    const nombres = dto.nombres?.trim();
    const apellidos = dto.apellidos?.trim();
    const email = dto.email?.trim().toLowerCase();
    const password = dto.password;
    const rolId = dto.rol_id;
    const areaId = dto.area_id?.trim();
    const grupo = dto.grupo?.trim().toUpperCase();

    if (!nombres || !apellidos || !email || !rolId) {
      throw new BadRequestException(
        'Todos los campos son obligatorios',
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Correo inválido');
    }

    if (typeof password !== 'string' || password.length < MINIMO_PASSWORD) {
      throw new BadRequestException(
        `La contraseña inicial (carnet) debe tener al menos ${MINIMO_PASSWORD} caracteres`,
      );
    }

    const supabase = this.supabaseService.client;

    const { data: rol, error: rolError } = await supabase
      .from('roles')
      .select('id, nombre')
      .eq('id', rolId)
      .maybeSingle();

    if (rolError) {
      throw new InternalServerErrorException(
        'Error al verificar el rol',
      );
    }

    if (!rol) {
      throw new BadRequestException('El rol no existe');
    }
   
    if (rol.nombre === 'RESPONSABLE_AEROLINEA') {
      await this.validarGrupoAerolinea(areaId, grupo);
    } else if (areaId || grupo) {
      throw new BadRequestException(
        'Este rol no requiere área ni grupo',
      );
    }


    const { data: existente, error: consultaError } =
      await supabase
        .from('usuarios')
        .select('id')
        .eq('email', email)
        .maybeSingle();

    if (consultaError) {
      throw new InternalServerErrorException(
        'Error al verificar el correo',
      );
    }

    if (existente) {
      throw new ConflictException(
        'El correo ya está registrado',
      );
    }

    const { data: cuentaAuth, error: cuentaError } =
      await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

    if (cuentaError || !cuentaAuth.user) {
      throw new BadRequestException(
        'No se pudo crear la cuenta: ' +
        (cuentaError?.message ?? 'Error desconocido'),
      );
    }

    const authUserId = cuentaAuth.user.id;

    const { data: nuevoUsuario, error: registroError } =
      await supabase
        .from('usuarios')
        .insert({
          nombres,
          apellidos,
          email,
          rol_id: rolId,
          auth_user_id: authUserId,
          estado: 'ACTIVO',
          area_id: rol.nombre === 'RESPONSABLE_AEROLINEA' ? areaId : null,
          grupo: rol.nombre === 'RESPONSABLE_AEROLINEA' ? grupo : null,
        })
        .select('id, nombres, apellidos, email, estado, rol_id, area_id, grupo')
        .single();

    if (registroError) {
      console.error('Error al registrar usuario:',registroError.message,);

      const { error: limpiezaError } =
        await supabase.auth.admin.deleteUser(authUserId);

      if (limpiezaError) {
        console.error('No se pudo revertir la cuenta en Supabase Auth:',limpiezaError.message,);
      }

      throw new InternalServerErrorException(
        'No se pudo completar el registro',
      );
    }

    const correoEnviado = opciones.enviarBienvenida ? await this.enviarCorreoBienvenida(email) : false;

    return {
      mensaje: opciones.enviarBienvenida
        ? this.mensajeRegistro('Usuario registrado correctamente.', correoEnviado)
        : 'Usuario registrado correctamente.',
      correo_enviado: correoEnviado,
      usuario: nuevoUsuario,
    };
  }

  private async enviarCorreoBienvenida(email: string): Promise<boolean> {
    const { error } = await this.supabaseService.client.auth
      .resetPasswordForEmail(email, { redirectTo: URL_ACTIVAR_CUENTA });

    if (error) {
      console.error('No se pudo enviar el correo de bienvenida:', error.message);
      return false;
    }

    return true;
  }

  private mensajeRegistro(base: string, correoEnviado: boolean): string {
    return correoEnviado
      ? `${base} Se envió un correo de bienvenida para que elija su contraseña.`
      : `${base} No se pudo enviar el correo de bienvenida; puede ingresar con su carnet.`;
  }

  async getRoles() {
    const { data, error } = await this.supabaseService.client
      .from('roles')
      .select('id, nombre')
      .in('nombre', ['ADMINISTRADORA', 'PLANIFICADOR', 'RESPONSABLE_AEROLINEA'])
      .order('nombre');

    if (error) {
      throw new InternalServerErrorException(
        'No se pudieron obtener los roles',
      );
    }

    return data;
  }

  async getAreas() {
    const { data, error } = await this.supabaseService.client
      .from('areas')
      .select('id, nombre')
      .eq('activa', true)
      .order('nombre');

    if (error) {
      throw new InternalServerErrorException(
        'No se pudieron obtener las áreas',
      );
    }

    return data;
  }

  async buscarAreaActiva(areaId: string): Promise<{ id: string; nombre: string }> {
    const { data: area, error } = await this.supabaseService.client
      .from('areas')
      .select('id, nombre, activa')
      .eq('id', areaId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException('Error al verificar el área');
    }

    if (!area || !area.activa) {
      throw new BadRequestException('El área no existe o está inactiva');
    }

    return area;
  }

  async validarGrupoAerolinea(areaId?: string, grupo?: string) {
    if (!areaId || !grupo) {
      throw new BadRequestException('El área y el grupo son obligatorios para BOA');
    }

    const area = await this.buscarAreaActiva(areaId);

    if (!GRUPOS_POR_AREA[area.nombre]?.includes(grupo)) {
      throw new BadRequestException(`El grupo ${grupo} no es válido para ${area.nombre}`);
    }
  }

  validarDatosConductor(
    dto: { telefono?: string; tipo?: string; licencia_numero?: string; licencia_vence?: string },
    vencimientoActual: string | null = null,
  ) {
    const telefono = dto.telefono?.trim();
    const tipo = dto.tipo?.trim().toUpperCase();
    const licenciaNumero = dto.licencia_numero?.trim();
    const licenciaVence = dto.licencia_vence?.trim() || null;

    if (!telefono || !tipo || !licenciaNumero) {
      throw new BadRequestException(
        'El teléfono, el tipo de vehículo y el número de licencia son obligatorios'
      );
    }

    if (!(TIPOS_VEHICULO as readonly string[]).includes(tipo)) {
      throw new BadRequestException(
        'El tipo de vehículo debe ser Móvil, Bus, Vagoneta o Coaster'
      );
    }

    if (licenciaVence && licenciaVence !== vencimientoActual) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(licenciaVence) || isNaN(Date.parse(licenciaVence))) {
        throw new BadRequestException('La fecha de vencimiento de la licencia no es válida');
      }

      const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date());
      if (licenciaVence < hoy) {
        throw new BadRequestException('La licencia de conducir está vencida');
      }
    }

    return { telefono, tipo, licencia_numero: licenciaNumero, licencia_vence: licenciaVence };
  }

  validarCoordenadas(
    latitud: unknown,
    longitud: unknown
  ): { latitud: number; longitud: number } | null {
    const vacio = (v: unknown) => v === undefined || v === null || v === '';

    if (vacio(latitud) && vacio(longitud)) {
      return null;
    }

    const lat = Number(latitud);
    const lng = Number(longitud);

    if (vacio(latitud) || vacio(longitud) || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new BadRequestException('Las coordenadas deben tener latitud y longitud numéricas');
    }

    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new BadRequestException(
        'Coordenadas fuera de rango: la latitud va de -90 a 90 y la longitud de -180 a 180'
      );
    }

    return { latitud: Number(lat.toFixed(6)), longitud: Number(lng.toFixed(6)) };
  }

  async createPassenger(dto: CreatePassengerDto) {
    const supabase = this.supabaseService.client;

    const nombres = dto.nombres?.trim();
    const apellidos = dto.apellidos?.trim();
    const email = dto.email?.trim().toLowerCase();
    const password = dto.password;
    const direccion = dto.direccion?.trim();
    const areaId = dto.area_id?.trim();

    if (!nombres || !apellidos || !email || !direccion || !areaId) {
      throw new BadRequestException(
        'Los nombres, apellidos, correo, dirección y área son obligatorios'
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Correo inválido');
    }

    if (typeof password !== 'string' || password.length < MINIMO_PASSWORD) {
      throw new BadRequestException(
        `La contraseña inicial (carnet) debe tener al menos ${MINIMO_PASSWORD} caracteres`
      );
    }

    const coordenadas = this.validarCoordenadas(dto.latitud, dto.longitud);
    const enlaceMapa =
      dto.enlace_mapa?.trim() ||
      (coordenadas ? enlaceDesdeCoordenadas(coordenadas.latitud, coordenadas.longitud) : null);

    const { data: rol, error: rolError } = await supabase
      .from('roles')
      .select('id')
      .eq('nombre', 'PASAJERO')
      .maybeSingle();

    if (rolError || !rol) {
      throw new InternalServerErrorException(
        'No se encontró el rol PASAJERO'
      );
    }

    const { data: area, error: areaError } = await supabase
      .from('areas')
      .select('id, activa')
      .eq('id', areaId)
      .maybeSingle();

    if (areaError) {
      throw new InternalServerErrorException(
        'No se pudo verificar el área'
      );
    }

    if (!area || !area.activa) {
      throw new BadRequestException(
        'El área seleccionada no existe o está inactiva'
      );
    }

    const { data: existente, error: consultaError } = await supabase
      .from('usuarios')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (consultaError) {
      throw new InternalServerErrorException(
        'Error al verificar el correo'
      );
    }

    if (existente) {
      throw new ConflictException(
        'El correo ya está registrado'
      );
    }

    let usuarioId: string | null = null;
    let authUserId: string | null = null;
    let ubicacionId: string | null = null;
    let pasajeroId: string | null = null;

    try {
      const resultado = await this.createUser({
        nombres,
        apellidos,
        email,
        password,
        rol_id: rol.id
      }, { enviarBienvenida: false });

      usuarioId = resultado.usuario.id;

      const { data: usuario, error: usuarioError } = await supabase
        .from('usuarios')
        .select('auth_user_id')
        .eq('id', usuarioId)
        .single();

      if (usuarioError || !usuario?.auth_user_id) {
        throw new Error('No se pudo recuperar la cuenta Auth');
      }

      authUserId = usuario.auth_user_id;

      const { data: ubicacion, error: ubicacionError } = await supabase
        .from('ubicaciones')
        .insert({
          direccion,
          enlace_mapa: enlaceMapa,
          referencia: dto.referencia?.trim() || null,
          latitud: coordenadas?.latitud ?? null,
          longitud: coordenadas?.longitud ?? null
        })
        .select('id')
        .single();

      if (ubicacionError || !ubicacion) {
        throw new Error(
          ubicacionError?.message || 'Error al crear ubicación'
        );
      }

      ubicacionId = ubicacion.id;

      const { data: pasajero, error: pasajeroError } = await supabase
        .from('pasajeros')
        .insert({
          usuario_id: usuarioId,
          ubicacion_id: ubicacionId,
          telefono: dto.telefono?.trim() || null,
          estado: 'ACTIVO'
        })
        .select('id')
        .single();

      if (pasajeroError || !pasajero) {
        throw new Error(
          pasajeroError?.message || 'Error al crear pasajero'
        );
      }

      pasajeroId = pasajero.id;

      const fechaInicio = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/La_Paz',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());

      const { error: asignacionError } = await supabase
        .from('asignaciones_area')
        .insert({
          pasajero_id: pasajeroId,
          area_id: area.id,
          grupo: dto.grupo?.trim().toUpperCase() || null,
          cargo: dto.cargo?.trim() || null,
          fecha_inicio: fechaInicio,
          fecha_fin: null
        });

      if (asignacionError) {
        throw new Error(asignacionError.message);
      }

      const correoEnviado = await this.enviarCorreoBienvenida(email);

      return {
        mensaje: this.mensajeRegistro('Pasajero registrado correctamente.', correoEnviado),
        correo_enviado: correoEnviado,
        usuario: resultado.usuario,
        pasajero_id: pasajeroId
      };

    } catch (error) {
      console.error('Error al registrar pasajero:', error);

      if (pasajeroId) {
        const { error: e } = await supabase
          .from('pasajeros')
          .delete()
          .eq('id', pasajeroId);

        if (e) console.error('Error al revertir pasajero:', e);
      }

      if (ubicacionId) {
        const { error: e } = await supabase
          .from('ubicaciones')
          .delete()
          .eq('id', ubicacionId);

        if (e) console.error('Error al revertir ubicación:', e);
      }

      if (usuarioId) {
        const { error: e } = await supabase
          .from('usuarios')
          .delete()
          .eq('id', usuarioId);

        if (e) console.error('Error al revertir usuario:', e);
      }

      if (authUserId) {
        const { error: e } = await supabase.auth.admin
          .deleteUser(authUserId);

        if (e) console.error('Error al revertir Auth:', e);
      }

      if (error instanceof BadRequestException ||
          error instanceof ConflictException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'No se pudo completar el registro del pasajero'
      );
    }
  }

  async createConductor(dto: CreateConductorDto) {
    const supabase = this.supabaseService.client;

    const datosConductor = this.validarDatosConductor(dto);

    const { data: rol, error: rolError } = await supabase
      .from('roles')
      .select('id')
      .eq('nombre', 'CONDUCTOR')
      .maybeSingle();

    if (rolError || !rol) {
      throw new InternalServerErrorException('No se encontró el rol CONDUCTOR');
    }

    const resultado = await this.createUser({
      nombres: dto.nombres,
      apellidos: dto.apellidos,
      email: dto.email,
      password: dto.password,
      rol_id: rol.id,
    }, { enviarBienvenida: false });

    const usuarioId = resultado.usuario.id;

    const { data: conductor, error: conductorError } = await supabase
      .from('conductores')
      .insert({
        usuario_id: usuarioId,
        ...datosConductor,
        activo: true,
      })
      .select('id')
      .single();

    if (conductorError || !conductor) {
      console.error('Error al registrar conductor:', conductorError?.message);
      await this.revertirUsuario(usuarioId);
      throw new InternalServerErrorException(
        'No se pudo completar el registro del conductor'
      );
    }

    const correoEnviado = await this.enviarCorreoBienvenida(resultado.usuario.email);

    return {
      mensaje: this.mensajeRegistro('Conductor registrado correctamente.', correoEnviado),
      correo_enviado: correoEnviado,
      usuario: resultado.usuario,
      conductor_id: conductor.id,
    };
  }

  private async revertirUsuario(usuarioId: string) {
    const supabase = this.supabaseService.client;

    const { data: usuario } = await supabase
      .from('usuarios')
      .select('auth_user_id')
      .eq('id', usuarioId)
      .maybeSingle();

    const { error: e1 } = await supabase.from('usuarios').delete().eq('id', usuarioId);
    if (e1) console.error('Error al revertir usuario:', e1.message);

    if (usuario?.auth_user_id) {
      const { error: e2 } = await supabase.auth.admin.deleteUser(usuario.auth_user_id);
      if (e2) console.error('Error al revertir Auth:', e2.message);
    }
  }

  async getGruposPorArea(areaId: string) {
    const hoy = new Date().toISOString().slice(0, 10);

    const { data, error } = await this.supabaseService.client
      .from('asignaciones_area')
      .select('grupo')
      .eq('area_id', areaId)
      .not('grupo', 'is', null)
      .lte('fecha_inicio', hoy)
      .or(`fecha_fin.is.null,fecha_fin.gte.${hoy}`);

    if (error) {
      console.error('Error al consultar grupos:', error.message);
      throw new InternalServerErrorException(
        'No se pudieron obtener los grupos'
      );
    }

    return [...new Set((data ?? []).map(a => String(a.grupo).trim().toUpperCase()))]
      .filter(g => g.length > 0)
      .sort();
  }

  async getPasajerosPorAreaYGrupo(areaId: string, grupo: string) {
    const supabase = this.supabaseService.client;

    const { data, error } = await supabase
      .from('asignaciones_area')
      .select(`
        pasajero_id,
        grupo,
        pasajeros!inner (
          id,
          estado,
          usuarios!inner (
            nombres,
            apellidos,
            estado
          )
        )
      `)
      .eq('area_id', areaId)
      .eq('grupo', grupo)
      .eq('pasajeros.estado', 'ACTIVO')
      .eq('pasajeros.usuarios.estado', 'ACTIVO')
      .lte('fecha_inicio', new Date().toISOString().slice(0, 10))
      .or(`fecha_fin.is.null,fecha_fin.gte.${new Date().toISOString().slice(0, 10)}`);

    if (error) {
      console.error('Error al consultar pasajeros:', error.message);
      throw new InternalServerErrorException(
        'No se pudieron obtener los pasajeros'
      );
    }

    return data;
  }
}
