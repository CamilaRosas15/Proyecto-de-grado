import { Controller,Get,Post,Patch,Body,Param,Query,Headers,ParseUUIDPipe,} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { ListasService, ConsultaListas } from './listas.service';
import { CreateListaDto, UpdateListaDto } from './dto/create-lista.dto';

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
    const usuario = await this.exigirAerolinea(authorization, 'crear');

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

  @Patch(':id')
  async actualizar(
    @Headers('authorization') authorization: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateListaDto,
  ) {
    const usuario = await this.exigirAerolinea(authorization, 'editar');

    return this.listasService.actualizar(id, dto, usuario.id);
  }

  @Patch(':id/revisada')
  async marcarRevisada(
    @Headers('authorization') authorization: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('cambios') cambios: string,
  ) {
    const usuario = await this.authService.exigirRol(
      authorization,
      ['PLANIFICADOR'],
      'Solo la planificadora AGAPEX puede revisar las listas',
    );

    return this.listasService.marcarRevisada(id, cambios, { usuarioId: usuario.id, rol: usuario.rol });
  }

  @Patch(':id/publicar')
  async publicar(
    @Headers('authorization') authorization: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const usuario = await this.exigirAerolinea(authorization, 'publicar');

    return this.listasService.publicar(id, usuario.id);
  }

  private exigirAerolinea(authorization: string, accion: string) {
    return this.authService.exigirRol(
      authorization,
      ['RESPONSABLE_AEROLINEA'],
      `No tienes permisos para ${accion} listas`,
    );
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
