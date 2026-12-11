import {Injectable,BadRequestException,ConflictException,InternalServerErrorException,} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  async createUser(dto: CreateUserDto) {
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

    if (password !== undefined) {
      if (typeof password !== 'string' || password.length < 8) {
        throw new BadRequestException(
          'La contraseña debe tener al menos 8 caracteres',
        );
      }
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
      if (!areaId || !grupo) {
        throw new BadRequestException(
          'El área y el grupo son obligatorios para BOA',
      );
    }

    const { data: area, error: areaError } = await supabase
      .from('areas')
      .select('id, nombre, activa')
      .eq('id', areaId)
      .maybeSingle();

    if (areaError) {
      throw new InternalServerErrorException(
        'Error al verificar el área',
      );
    }

    if (!area || !area.activa) {
      throw new BadRequestException(
        'El área no existe o está inactiva',
      );
    }

    const gruposPermitidos: Record<string, string[]> = {
      'Tráfico': ['A', 'B', 'C'],
      'Mantenimiento': ['A', 'B', 'C', 'D'],
      'Administración': ['A'],
      'Carga': ['A'],
      'Rampa': ['A'],
    };

    const permitidos = gruposPermitidos[area.nombre];

    if (!permitidos || !permitidos.includes(grupo)) {
      throw new BadRequestException(
        `El grupo ${grupo} no es válido para ${area.nombre}`,
      );
    }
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

    let authUserId: string;

    if (password !== undefined) {
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (error || !data.user) {
        throw new BadRequestException(
          'No se pudo crear la cuenta: ' +
          (error?.message ?? 'Error desconocido'),
        );
      }

      authUserId = data.user.id;

    } else {
      const { data, error } = await supabase.auth.admin.inviteUserByEmail(
        email,
        {
          redirectTo: 'http://localhost:4200/activar-cuenta',
        },
      );

      if (error || !data.user) {
        throw new BadRequestException(
          'No se pudo enviar la invitación',
        );
      }

      authUserId = data.user.id;
    }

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

    return {
      mensaje: password !== undefined
        ? 'Usuario registrado con contraseña inicial'
        : 'Usuario registrado e invitación enviada',
      usuario: nuevoUsuario,  
    };
  }

  async getRoles() {
    const { data, error } = await this.supabaseService.client
      .from('roles')
      .select('id, nombre')
      .in('nombre', ['PLANIFICADOR', 'RESPONSABLE_AEROLINEA'])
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
}
