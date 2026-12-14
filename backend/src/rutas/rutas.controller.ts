import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { RutasService } from './rutas.service';
import { Sentido } from './rutas.comun';

const ESTRATEGIA_POR_DEFECTO = 'BARRIDO_POR_DIRECCION';

@Controller('rutas')
export class RutasController {
  constructor(
    private readonly rutasService: RutasService,
    private readonly authService: AuthService,
  ) {}

  @Get('estrategias')
  async estrategias(@Headers('authorization') authorization: string) {
    await this.verificarPlanificador(authorization);
    return this.rutasService.listarEstrategias();
  }

  @Get('simulacion')
  async simulacion(
    @Headers('authorization') authorization: string,
    @Query('estrategia') estrategia?: string,
    @Query('sentido') sentido?: string,
  ) {
    await this.verificarPlanificador(authorization);
    return this.rutasService.calcularSimulacion(
      estrategia?.trim() || ESTRATEGIA_POR_DEFECTO,
      this.leerSentido(sentido),
    );
  }

  @Get('lista/:id')
  async paraLista(
    @Headers('authorization') authorization: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('estrategia') estrategia?: string,
    @Query('sentido') sentido?: string,
  ) {
    const usuarioId = await this.verificarPlanificador(authorization);
    return this.rutasService.calcularParaLista(
      id,
      { usuarioId, rol: 'PLANIFICADOR' },
      estrategia?.trim() || ESTRATEGIA_POR_DEFECTO,
      this.leerSentido(sentido),
    );
  }

  private leerSentido(sentido?: string): Sentido {
    const valor = (sentido ?? 'IDA').trim().toUpperCase();
    if (valor !== 'IDA' && valor !== 'REGRESO') {
      throw new BadRequestException('El sentido debe ser IDA o REGRESO');
    }
    return valor;
  }

  private async verificarPlanificador(authorization: string): Promise<string> {
    const usuario = await this.authService.getCurrentUser(authorization);
    const roles = usuario.roles as { nombre: string } | { nombre: string }[] | null;
    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    if (rol !== 'PLANIFICADOR') {
      throw new ForbiddenException('Solo la planificadora AGAPEX puede calcular rutas');
    }
    return usuario.id as string;
  }
}
