import { Controller, Get, Patch, Param, Headers, ParseUUIDPipe } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { NotificacionesService } from './notificaciones.service';

@Controller('notificaciones')
export class NotificacionesController {
  constructor(
    private readonly notificacionesService: NotificacionesService,
    private readonly authService: AuthService,
  ) {}

  @Get()
  async listar(@Headers('authorization') authorization: string) {
    const usuario = await this.authService.getCurrentUser(authorization);
    return this.notificacionesService.listar(usuario.id);
  }

  @Get('no-leidas')
  async contarNoLeidas(@Headers('authorization') authorization: string) {
    const usuario = await this.authService.getCurrentUser(authorization);
    return this.notificacionesService.contarNoLeidas(usuario.id);
  }

  @Patch('leidas')
  async marcarTodasLeidas(@Headers('authorization') authorization: string) {
    const usuario = await this.authService.getCurrentUser(authorization);
    return this.notificacionesService.marcarTodasLeidas(usuario.id);
  }

  @Patch(':id/leida')
  async marcarLeida(
    @Headers('authorization') authorization: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const usuario = await this.authService.getCurrentUser(authorization);
    return this.notificacionesService.marcarLeida(id, usuario.id);
  }
}
