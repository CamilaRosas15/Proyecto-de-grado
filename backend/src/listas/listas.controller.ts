import { Controller,Get,Post,Patch,Body,Param,Query,Headers,ForbiddenException,ParseUUIDPipe,} from '@nestjs/common';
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
    const { usuarioId, rol } = await this.obtenerUsuario(authorization);

    if (rol !== 'RESPONSABLE_AEROLINEA') {
      throw new ForbiddenException('No tienes permisos para crear listas');
    }

    return this.listasService.crear(dto, usuarioId);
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
    const { usuarioId, rol } = await this.obtenerUsuario(authorization);

    if (rol !== 'RESPONSABLE_AEROLINEA') {
      throw new ForbiddenException('No tienes permisos para publicar listas');
    }

    return this.listasService.publicar(id, usuarioId);
  }

  private async obtenerUsuario(authorization: string) {
    const usuario = await this.authService.getCurrentUser(authorization);

    const roles = usuario.roles as | { nombre: string } | { nombre: string }[] | null;

    const rol = Array.isArray(roles) ? roles[0]?.nombre : roles?.nombre;

    return { usuarioId: usuario.id as string, rol };
  }

  private async obtenerConsulta(authorization: string): Promise<ConsultaListas> {
    const { usuarioId, rol } = await this.obtenerUsuario(authorization);

    if (rol !== 'RESPONSABLE_AEROLINEA' && rol !== 'PLANIFICADOR') {
      throw new ForbiddenException('No tienes permisos para consultar listas');
    }

    return { usuarioId, rol };
  }
}
