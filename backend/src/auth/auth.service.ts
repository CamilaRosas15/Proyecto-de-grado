
import {Injectable,UnauthorizedException,ForbiddenException,} from '@nestjs/common';

import { SupabaseService } from '../supabase/supabase.service';

export type Rol =
  | 'ADMINISTRADORA'
  | 'PLANIFICADOR'
  | 'RESPONSABLE_AEROLINEA'
  | 'CONDUCTOR'
  | 'PASAJERO';

@Injectable()
export class AuthService {
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  async exigirRol<R extends Rol>(authorization: string, permitidos: R[], mensaje: string) {
    const usuario = await this.getCurrentUser(authorization);
    const roles = usuario.roles as { nombre: string } | { nombre: string }[] | null;
    const rol = (Array.isArray(roles) ? roles[0] : roles)?.nombre as R;

    if (!permitidos.includes(rol)) {
      throw new ForbiddenException(mensaje);
    }

    return { ...usuario, id: usuario.id as string, rol };
  }

  async getCurrentUser(authorization?: string) {
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice(7)
      : null;

    if (!token) {
      throw new UnauthorizedException('Token no proporcionado');
    }

    const { data: authData, error: authError } =
      await this.supabaseService.client.auth.getUser(token);

    if (authError || !authData.user) {
      throw new UnauthorizedException('Sesión inválida');
    }

    const { data: usuario, error: userError } =
      await this.supabaseService.client
        .from('usuarios')
        .select(`id,nombres,apellidos,email,estado,area_id,grupo,roles (nombre)`)
        .eq('auth_user_id', authData.user.id)
        .single();

    if (userError || !usuario) {
      throw new ForbiddenException(
        'Usuario no registrado en AGAPEX',
      );
    }

    if (usuario.estado !== 'ACTIVO') {
      throw new ForbiddenException('Usuario inactivo');
    }

    return usuario;
  }
}
