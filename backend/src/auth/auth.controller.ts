import {
  Controller,
  Get,
  Headers,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

import { SupabaseService } from '../supabase/supabase.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly supabaseService: SupabaseService,
  ) {}

  @Get('me')
  async getCurrentUser(
    @Headers('authorization') authorization?: string,
  ) {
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
        .select(`
          id,
          nombres,
          apellidos,
          email,
          estado,
          roles (
            nombre
          )
        `)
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
