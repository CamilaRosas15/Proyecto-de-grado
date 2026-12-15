import { Body, Controller, Get, Headers, Post, Query } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { CreateRegistroDto, RegistrosService } from './registros.service';

@Controller('registros')
export class RegistrosController {
  constructor(
    private readonly registrosService: RegistrosService,
    private readonly authService: AuthService,
  ) {}

  @Get('conductores')
  async conductores(@Headers('authorization') authorization: string) {
    await this.exigirPasajero(authorization);
    return this.registrosService.listarConductores();
  }

  @Get('viajes')
  async viajes(@Headers('authorization') authorization: string) {
    const usuario = await this.exigirPasajero(authorization);
    return this.registrosService.listarViajes(usuario.id);
  }

  @Get('hojas')
  async hojas(
    @Headers('authorization') authorization: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
  ) {
    await this.authService.exigirRol(
      authorization,
      ['ADMINISTRADORA'],
      'Solo la administradora puede ver las hojas de servicio',
    );
    return this.registrosService.listarHojas(desde, hasta);
  }

  @Get()
  async listar(@Headers('authorization') authorization: string) {
    const usuario = await this.exigirPasajero(authorization);
    return this.registrosService.listar(usuario.id);
  }

  @Post()
  async crear(
    @Headers('authorization') authorization: string,
    @Body() dto: CreateRegistroDto,
  ) {
    const usuario = await this.exigirPasajero(authorization);
    return this.registrosService.crear(usuario.id, dto);
  }

  private exigirPasajero(authorization: string) {
    return this.authService.exigirRol(
      authorization,
      ['PASAJERO'],
      'Solo el personal transportado puede registrar sus servicios',
    );
  }
}
