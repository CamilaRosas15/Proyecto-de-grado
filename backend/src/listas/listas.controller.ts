import { Controller,Get,Post,Patch,Body,Param,Query,Headers,ParseUUIDPipe,} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { ListasService, ConsultaListas } from './listas.service';
import { CreateListaDto } from './dto/create-lista.dto';

@Controller('listas')
export class ListasController {
  constructor(
    private readonly listasService: ListasService,
    private readonly authService: AuthService,
  ) {}

  @Post()
  async crear(
    @Headers('authorization') authorization: string,
    @Body() dto: CreateListaDto,
  ) {
    const usuario = await this.authService.exigirRol(
      authorization,
      ['RESPONSABLE_AEROLINEA'],
      'No tienes permisos para crear listas',
    );

    return this.listasService.crear(dto, usuario.id);
  }

  @Get()
  async listar(
    @Headers('authorization') authorization: string,
    @Query('fecha') fecha?: string,
  ) {
    const consulta = await this.obtenerConsulta(authorization);
    return this.listasService.listar(consulta, fecha?.trim() || undefined);
  }

  @Get(':id')
  async obtener(
    @Headers('authorization') authorization: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const consulta = await this.obtenerConsulta(authorization);
    return this.listasService.obtener(id, consulta);
  }

  @Patch(':id/publicar')
  async publicar(
    @Headers('authorization') authorization: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const usuario = await this.authService.exigirRol(
      authorization,
      ['RESPONSABLE_AEROLINEA'],
      'No tienes permisos para publicar listas',
    );

    return this.listasService.publicar(id, usuario.id);
  }

  private async obtenerConsulta(authorization: string): Promise<ConsultaListas> {
    const usuario = await this.authService.exigirRol(
      authorization,
      ['RESPONSABLE_AEROLINEA', 'PLANIFICADOR'],
      'No tienes permisos para consultar listas',
    );

    return { usuarioId: usuario.id, rol: usuario.rol };
  }
}
